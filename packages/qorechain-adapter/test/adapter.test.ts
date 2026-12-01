import { afterEach, describe, expect, it, vi } from "vitest";
import {
  assertDiana,
  createOrImport,
  prepareNativeTransaction,
  readReceipt,
} from "../src/index.js";

afterEach(() => vi.unstubAllGlobals());

describe("independent native transaction adapter", () => {
  it("rejects a wrong chain before reading any account state", async () => {
    const fetch = vi.fn(async () =>
      Response.json({ default_node_info: { network: "qorechain-vladi" } }),
    );
    vi.stubGlobal("fetch", fetch);
    await expect(assertDiana()).rejects.toThrow("did not confirm the Diana");
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("validates recovery material and derives the same public address on import", async () => {
    const created = await createOrImport();
    const imported = await createOrImport(created.mnemonic);
    expect(imported.account.cosmos).toBe(created.account.cosmos);
    expect(imported.account.pqc.publicKey).toEqual(created.account.pqc.publicKey);
    await expect(createOrImport("invalid recovery material")).rejects.toThrow(
      "Invalid recovery phrase",
    );
    created.account.pqc.secretKey.fill(0);
    imported.account.pqc.secretKey.fill(0);
  });

  it("builds a real SDK hybrid transaction when the registered key and chain fixtures match", async () => {
    const { account } = await createOrImport();
    const fetch = vi.fn(async (url: string) => {
      if (url.endsWith("/node_info"))
        return Response.json({ default_node_info: { network: "qorechain-diana" } });
      if (url.includes("/bank/"))
        return Response.json({ balances: [{ denom: "uqor", amount: "999999" }] });
      if (url.includes("/pqc/v1/account/"))
        return Response.json({
          found: true,
          account: {
            algorithm_id: 1,
            possession_proven: true,
            public_key: Buffer.from(account.pqc.publicKey).toString("base64"),
          },
        });
      if (url.includes("/auth/"))
        return Response.json({
          account: { address: account.cosmos, account_number: "2", sequence: "0" },
        });
      if (url.endsWith("/protocol_features"))
        return Response.json({ features: [{ name: "pqc-sign-bytes-v2", enabled: true }] });
      throw new Error("Unexpected fixture request");
    });
    vi.stubGlobal("fetch", fetch);
    const choice = {
      kind: "send",
      recipient: "qor18gkv3hqykjpjf6whc7xzsfyd7l4c2xaxnfvqw8",
      amountUqor: "1000",
    } as const;
    try {
      const transaction = await prepareNativeTransaction(account, choice);
      expect(transaction.hash).toMatch(/^[0-9A-F]{64}$/);
      expect(transaction.bytes.length).toBeGreaterThan(4627);
      expect(fetch.mock.calls.some(([url]) => url.endsWith("/txs"))).toBe(false);
    } finally {
      account.pqc.secretKey.fill(0);
    }
  });

  it("requires the hybrid event for a successful native send receipt", async () => {
    const hash = "AB".repeat(32);
    vi.stubGlobal("fetch", async (url: string) =>
      url.endsWith("/node_info")
        ? Response.json({ default_node_info: { network: "qorechain-diana" } })
        : Response.json({ tx_response: { code: 0, height: "123", txhash: hash, events: [] } }),
    );
    await expect(readReceipt(hash, "send")).resolves.toEqual({
      status: "incomplete",
      height: "123",
    });
  });
});
