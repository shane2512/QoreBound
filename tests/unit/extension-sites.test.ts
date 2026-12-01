import { describe, expect, it, vi } from "vitest";
import type { Sender, SiteReply } from "../../apps/extension/chrome.js";
import type { VaultReply } from "../../packages/shared-types/src/vault-messages.js";
import {
  createSiteAccess,
  demoOrigin,
  isDemoAccountRequest,
} from "../../apps/extension/background/site-access.js";
import { decodeManualSend } from "../../packages/transaction-decoder/src/index.js";

const adapter = vi.hoisted(() => ({
  owner: "qor1tjuenuc0cngna0ufhqy0hhp0hq86f72gy8d2x6",
  signed: vi.fn(),
  broadcast: vi.fn(async () => "pending" as const),
  relay: vi.fn(
    async (
      _account: unknown,
      _data: string,
      assertActive: () => void,
      recordWindow: (hash: string) => Promise<void>,
      recordSubmission: (hash: `0x${string}`) => Promise<void>,
    ) => {
      assertActive();
      const hash = ("0x" + "b".repeat(64)) as `0x${string}`;
      await recordWindow("C".repeat(64));
      await recordSubmission(hash);
      return hash;
    },
  ),
}));
vi.mock("../../packages/qorechain-adapter/src/kernel-payment.js", () => ({
  KernelPaymentError: class extends Error {},
  windowBlocks: 200,
  windowFeeCapUqor: 2_000_000n,
  reviewKernelProposal: async (input: string) => ({
    input,
    view: {
      recipient: "fixture",
      asset: "fixture",
      owner: "fixture",
      amount: "1",
      policyId: "fixture",
      remainingBudget: "1",
    },
  }),
  relayKernelProposal: adapter.relay,
}));
vi.mock("../../packages/qorechain-adapter/src/index.js", () => ({
  createOrImport: async () => ({
    mnemonic: "fixture only",
    account: { cosmos: adapter.owner, pqc: { secretKey: new Uint8Array(1) } },
  }),
  readWallet: async () => ({ pq: "verified" }),
  prepareNativeTransaction: async (
    _account: unknown,
    action: unknown,
    beforeSign: () => Promise<void>,
  ) => {
    await beforeSign();
    adapter.signed(action);
    return { hash: "A".repeat(64), bytes: new Uint8Array() };
  },
  broadcast: adapter.broadcast,
}));

const connect = { type: "qorebound.connect" };
const sender = {
  id: "test-extension",
  origin: demoOrigin,
  url: demoOrigin + "/demo-dapp",
  frameId: 0,
  tab: { id: 1 },
};

function setup() {
  let timestamp = 10_000;
  const records = new Map<string, unknown>();
  const storage = {
    get: async (key: string) => ({ [key]: records.get(key) }),
    set: async (values: Record<string, unknown>) => {
      for (const [key, value] of Object.entries(values)) records.set(key, value);
    },
    remove: async (key: string) => {
      records.delete(key);
    },
  };
  const address = vi.fn(async () => "qor1public-address-fixture");
  const open = vi.fn(async () => undefined);
  return {
    gate: createSiteAccess(storage, address, () => timestamp, open),
    address,
    open,
    expire() {
      timestamp += 120_000;
    },
  };
}

describe("demo dApp address access", () => {
  it("opens trusted approval windows and signs only after unlock and explicit payment approval", async () => {
    type Handler = (
      value: unknown,
      sender: Sender,
      respond: (value: VaultReply | SiteReply) => void,
    ) => boolean | undefined;
    let handler: Handler | undefined;
    const extension = "chrome-extension://test-extension/";
    const values = new Map<string, unknown>();
    const open = vi.fn(async () => undefined);
    vi.stubGlobal("chrome", {
      runtime: {
        id: "test-extension",
        getURL: (path: string) => extension + path,
        onMessage: {
          addListener(listener: Handler) {
            handler = listener;
          },
        },
      },
      windows: { create: open },
      storage: {
        local: {
          async setAccessLevel() {},
          async get(key: string) {
            return { [key]: values.get(key) };
          },
          async set(records: Record<string, unknown>) {
            for (const [key, value] of Object.entries(records)) values.set(key, value);
          },
          async remove(key: string) {
            values.delete(key);
          },
        },
      },
    });
    try {
      await import("../../apps/extension/background/index.js");
      const popup = { id: "test-extension", url: extension + "apps/extension/popup/index.html" };
      const request = (value: unknown, actor: Sender) =>
        new Promise((resolve, reject) => {
          if (handler?.(value, actor, resolve) !== true) reject(new Error("Message ignored"));
        });
      await expect(request({ type: "vault.status" }, popup)).resolves.toMatchObject({
        ok: true,
        state: "empty",
      });
      await expect(request(connect, sender)).resolves.toMatchObject({
        ok: false,
        reason: "APPROVAL_REQUIRED",
      });
      const approvalPage = { ...popup, url: popup.url + "?approve=site" };
      expect(open).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({ url: approvalPage.url, type: "popup" }),
      );
      await expect(request({ type: "wallet.read" }, approvalPage)).rejects.toThrow(
        "Message ignored",
      );
      const proposal = {
        type: "qorebound.propose",
        capabilityId: "11111111-1111-1111-1111-111111111111",
        transaction: {},
      };
      await expect(request(proposal, { ...sender, frameId: 1 })).rejects.toThrow("Message ignored");
      await expect(request(proposal, sender)).resolves.toEqual({
        ok: false,
        reason: "PROPOSAL_REJECTED",
      });
      await expect(request({ type: "agent.status" }, approvalPage)).rejects.toThrow(
        "Message ignored",
      );
      await expect(request({ type: "agent.status" }, sender)).rejects.toThrow("Message ignored");
      await expect(request({ type: "site.status" }, approvalPage)).resolves.toMatchObject({
        ok: true,
        site: { status: "pending" },
      });
      await expect(request({ type: "site.status" }, popup)).resolves.toMatchObject({
        ok: true,
        site: { status: "pending" },
      });
      const password = "local test password";
      const recipient = "qor1925c5s4w4pjvdmfqk2mg9vg434aqfsu4sumur7";
      const action = { kind: "send", recipient, amountUqor: "100000" } as const;
      const tx = decodeManualSend(action, adapter.owner);
      await expect(
        request({ type: "vault.import", phrase: "fixture only", password }, popup),
      ).resolves.toMatchObject({ ok: true, state: "locked" });
      await expect(
        request({ type: "vault.unlock", password }, approvalPage),
      ).resolves.toMatchObject({ ok: true, state: "unlocked" });
      await expect(request({ type: "site.approve" }, approvalPage)).resolves.toMatchObject({
        ok: true,
        site: { status: "approved" },
      });
      await request({ type: "vault.lock" }, popup);
      await expect(request(connect, sender)).resolves.toEqual({
        ok: false,
        reason: "WALLET_LOCKED",
      });
      expect(open).toHaveBeenCalledTimes(2);
      expect(open).toHaveBeenLastCalledWith(expect.objectContaining({ url: approvalPage.url }));
      const poll = { type: "qorebound.connect.status" };
      await expect(request(poll, sender)).resolves.toEqual({ ok: false, reason: "WALLET_LOCKED" });
      expect(open).toHaveBeenCalledTimes(2);
      await request({ type: "vault.unlock", password }, approvalPage);
      await expect(request(poll, sender)).resolves.toEqual({
        ok: true,
        address: adapter.owner,
        chainId: "qorechain-diana",
      });
      expect(open).toHaveBeenCalledTimes(2);
      const grant = (await request(
        { type: "agent.issue", recipient, maxAmountUqor: "100000" },
        popup,
      )) as Extract<VaultReply, { ok: true }>;
      const id = grant.agent!.id;
      const payment = { ...popup, url: popup.url + "?approve=payment&id=" + id };
      await request({ type: "vault.lock" }, popup);
      await expect(
        request(
          {
            type: "qorebound.propose",
            capabilityId: id,
            transaction: { chainId: tx.chainId, messages: [tx.message], fee: tx.fee },
          },
          sender,
        ),
      ).resolves.toEqual({ ok: true, proposal: "AWAITING_REVIEW", windowOpened: true });
      expect(open).toHaveBeenLastCalledWith(
        expect.objectContaining({ url: payment.url, type: "popup" }),
      );
      await expect(request({ type: "agent.review", id }, payment)).resolves.toMatchObject({
        ok: false,
      });
      await expect(request({ type: "agent.confirm", id }, sender)).rejects.toThrow(
        "Message ignored",
      );
      await expect(request({ type: "agent.confirm", id }, popup)).rejects.toThrow(
        "Message ignored",
      );
      await expect(request({ type: "wallet.preview", action }, payment)).rejects.toThrow(
        "Message ignored",
      );
      await expect(request({ type: "kernel.preview", proposal: "0x00" }, sender)).rejects.toThrow(
        "Message ignored",
      );
      await expect(request({ type: "kernel.confirm", id }, payment)).rejects.toThrow(
        "Message ignored",
      );
      await expect(request({ type: "kernel.confirm", id }, popup)).resolves.toMatchObject({
        ok: false,
      });
      await expect(request({ type: "vault.unlock", password }, payment)).resolves.toMatchObject({
        ok: true,
        state: "unlocked",
      });
      await expect(request({ type: "agent.confirm", id }, payment)).resolves.toMatchObject({
        ok: false,
      });
      await expect(request({ type: "agent.review", id }, payment)).resolves.toMatchObject({
        ok: true,
        preview: { action, origin: demoOrigin },
      });
      expect(adapter.signed).not.toHaveBeenCalled();
      expect(adapter.broadcast).not.toHaveBeenCalled();
      await expect(request({ type: "agent.confirm", id }, payment)).resolves.toMatchObject({
        ok: true,
        activity: { status: "pending" },
      });
      await expect(request({ type: "agent.confirm", id }, payment)).resolves.toMatchObject({
        ok: false,
      });
      expect(adapter.signed).toHaveBeenCalledExactlyOnceWith(action);
      expect(adapter.broadcast).toHaveBeenCalledTimes(1);
      values.delete("qorebound.lastWalletTransaction");
      const review = (await request(
        { type: "kernel.preview", proposal: "0x1234" },
        popup,
      )) as Extract<VaultReply, { ok: true }>;
      expect(adapter.relay).not.toHaveBeenCalled();
      const approval = { type: "kernel.confirm", id: review.kernelPreview!.id };
      await expect(request(approval, sender)).rejects.toThrow("Message ignored");
      await expect(request(approval, popup)).resolves.toMatchObject({
        ok: true,
        kernelActivity: { hash: "0x" + "b".repeat(64), windowHash: "C".repeat(64) },
      });
      await expect(request(approval, popup)).resolves.toMatchObject({ ok: false });
      expect(adapter.relay).toHaveBeenCalledTimes(1);
      await request({ type: "vault.lock" }, popup);
    } finally {
      vi.unstubAllGlobals();
    }
  }, 10_000);

  it("requires browser-supplied origin, exact path and top-level frame", () => {
    expect(isDemoAccountRequest(connect, sender, "test-extension")).toBe(true);
    expect(isDemoAccountRequest(connect, { ...sender, origin: "null" }, "test-extension")).toBe(
      false,
    );
    expect(
      isDemoAccountRequest(connect, { ...sender, url: demoOrigin + "/judge" }, "test-extension"),
    ).toBe(false);
    expect(isDemoAccountRequest(connect, { ...sender, frameId: 1 }, "test-extension")).toBe(false);
    expect(
      isDemoAccountRequest(connect, { ...sender, id: "another-extension" }, "test-extension"),
    ).toBe(false);
    expect(isDemoAccountRequest(connect, { ...sender, tab: {} }, "test-extension")).toBe(false);
    expect(isDemoAccountRequest({ ...connect, origin: demoOrigin }, sender, "test-extension")).toBe(
      false,
    );
    expect(isDemoAccountRequest({ type: "wallet.confirm" }, sender, "test-extension")).toBe(false);
  });

  it("never reads an address before approval or after revocation", async () => {
    const { gate, address, open } = setup();
    await expect(gate.approve()).rejects.toThrow("expired");
    await expect(gate.connect(false)).resolves.toEqual({
      ok: false,
      reason: "DECLINED_OR_EXPIRED",
    });
    expect(open).not.toHaveBeenCalled();
    await expect(gate.connect()).resolves.toEqual({ ok: false, reason: "APPROVAL_REQUIRED" });
    await expect(gate.connect(false)).resolves.toEqual({ ok: false, reason: "APPROVAL_REQUIRED" });
    expect(open).toHaveBeenCalledTimes(1);
    expect(address).not.toHaveBeenCalled();
    await expect(gate.status()).resolves.toBe("pending");
    await gate.approve();
    await expect(gate.connect(false)).resolves.toEqual({
      ok: true,
      address: "qor1public-address-fixture",
      chainId: "qorechain-diana",
    });
    await gate.revoke();
    await expect(gate.connect(false)).resolves.toEqual({
      ok: false,
      reason: "DECLINED_OR_EXPIRED",
    });
    expect(open).toHaveBeenCalledTimes(1);
    expect(address).toHaveBeenCalledTimes(1);
  });

  it("expires requests and withholds addresses when the vault is locked", async () => {
    const { gate, address, expire } = setup();
    await gate.connect();
    expire();
    await expect(gate.approve()).rejects.toThrow("expired");
    await gate.connect();
    await gate.approve();
    address.mockRejectedValue(new Error("Vault locked"));
    await expect(gate.connect()).resolves.toEqual({ ok: false, reason: "WALLET_LOCKED" });
  });
});
