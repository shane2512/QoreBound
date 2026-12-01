import { EncryptedVault } from "../../../packages/vault/src/index.js";
import {
  broadcast,
  createOrImport,
  prepareNativeTransaction,
  readReceipt,
  readWallet,
} from "../../../packages/qorechain-adapter/src/index.js";
import { decodeManualSend, feeUqor } from "../../../packages/transaction-decoder/src/index.js";
import {
  KernelPaymentError,
  readKernelReceipt,
  relayKernelProposal,
  reviewKernelProposal,
  windowBlocks,
  windowFeeCapUqor,
} from "../../../packages/qorechain-adapter/src/kernel-payment.js";
import {
  isTrustedVaultSender,
  isVaultRequest,
  type Activity,
  type KernelActivity,
  type NativeAction,
  type VaultReply,
  type VaultRequest,
} from "../../../packages/shared-types/src/vault-messages.js";
import { chrome } from "../chrome.js";
import { createAgentAccess } from "./agent-access.js";
import { createSiteAccess, demoOrigin, isDemoAccountRequest, isDemoSender } from "./site-access.js";

const key = "qorebound.vault.v1";
const activityKey = "qorebound.lastWalletTransaction";
const kernelActivityKey = "qorebound.lastKernelPayment";
const storage = chrome.storage.local;
const popup = chrome.runtime.getURL("apps/extension/popup/index.html");
const sitePopup = popup + "?approve=site";
const paymentPopupPrefix = popup + "?approve=payment&id=";
function openPayment(id: string) {
  return chrome.windows.create({
    url: paymentPopupPrefix + id,
    type: "popup",
    focused: true,
    width: 430,
    height: 540,
  });
}
const sitePopupRequests = new Set([
  "vault.status",
  "vault.unlock",
  "site.status",
  "site.approve",
  "site.revoke",
]);
const restricted = Promise.resolve()
  .then(() => storage.setAccessLevel({ accessLevel: "TRUSTED_CONTEXTS" }))
  .then(
    () => true,
    () => false,
  );
const vault = new EncryptedVault({
  async read() {
    return (await storage.get(key))[key];
  },
  async write(record) {
    await storage.set({ [key]: record });
  },
});

let approval: { id: string; action: NativeAction; deadline: number; agentId?: string } | undefined;
let kernelApproval: { id: string; data: string; deadline: number } | undefined;
let signing = false;
const getWalletAddress = () =>
  vault.use(async (bytes, active) => {
    const { account } = await createOrImport(new TextDecoder().decode(bytes));
    try {
      active();
      return account.cosmos;
    } finally {
      account.pqc.secretKey.fill(0);
    }
  });
const siteAccess = createSiteAccess(storage, getWalletAddress, Date.now, () =>
  chrome.windows.create({
    url: sitePopup,
    type: "popup",
    focused: true,
    width: 410,
    height: 520,
  }),
);
const agentAccess = createAgentAccess(
  storage,
  async () => (await siteAccess.status()) === "approved",
  getWalletAddress,
);
const publicErrors = new Set([
  "Approve the demo site before creating a capability.",
  "The site connection request has expired.",
  "Invalid recovery phrase.",
  "Vault authentication failed.",
  "A vault already exists.",
  "Vault locked. Unlock it to continue.",
  "Vault locked.",
  "Payment review has expired.",
  "Payment review has expired. Review it again.",
  "Payment proposal is no longer available.",
  "Payment proposal belongs to another wallet.",
  "The wallet's post-quantum registration does not match this action.",
  "Could not open the payment window.",
  "Check the pending transaction first.",
  "Not enough test QOR for the amount and fee.",
  "Choose a recipient other than this wallet.",
  "Enter a valid QoreChain recipient.",
  "Post-quantum account status does not allow this action.",
]);

async function activity() {
  const value = (await storage.get(activityKey))[activityKey] as Activity | undefined;
  if (!value) return undefined;
  if (
    !/^[0-9A-F]{64}$/.test(value.hash) ||
    (value.kind !== "register" && value.kind !== "send") ||
    !["pending", "confirmed", "rejected", "incomplete"].includes(value.status)
  )
    throw new Error("Invalid transaction record.");
  return value;
}

async function route(request: VaultRequest): Promise<VaultReply> {
  if (!(await restricted)) throw new Error("Local extension storage is unavailable.");
  if (request.type === "kernel.preview") {
    kernelApproval = undefined;
    if (signing || (await activity())?.status === "pending")
      throw new Error("Check the pending transaction first.");
    const latest = (await storage.get(kernelActivityKey))[kernelActivityKey] as
      KernelActivity | undefined;
    if (latest?.hash && (!latest.outcome || latest.outcome === "INCOMPLETE_EVIDENCE"))
      throw new KernelPaymentError("Check the last kernel payment before submitting another.");
    return vault.use(async (bytes, active) => {
      const { account } = await createOrImport(new TextDecoder().decode(bytes));
      try {
        const { input, view } = await reviewKernelProposal(
          request.proposal,
          account.evm as `0x${string}`,
        );
        active();
        const id = crypto.randomUUID();
        kernelApproval = { id, data: input, deadline: Date.now() + 90_000 };
        return {
          ok: true,
          state: "unlocked",
          kernelPreview: {
            id,
            ...view,
            windowBlocks,
            windowFeeCapUqor: windowFeeCapUqor.toString(),
            nativeFeeUqor: feeUqor,
          },
        };
      } finally {
        account.pqc.secretKey.fill(0);
      }
    });
  }
  if (request.type === "kernel.confirm") {
    const approved = kernelApproval;
    if (signing || approved?.id !== request.id || approved.deadline <= Date.now())
      throw new Error("Payment review has expired. Review it again.");
    kernelApproval = undefined;
    signing = true;
    try {
      if ((await activity())?.status === "pending")
        throw new Error("Check the pending transaction first.");
      const payment = await vault.use(async (bytes, active) => {
        const { account } = await createOrImport(new TextDecoder().decode(bytes));
        try {
          const assertActive = () => {
            active();
            if (approved.deadline <= Date.now()) throw new Error("Payment review has expired.");
          };
          let windowHash = "";
          const hash = await relayKernelProposal(
            account,
            approved.data,
            assertActive,
            async (hash) => {
              windowHash = hash;
              await storage.set({ [kernelActivityKey]: { windowHash } });
            },
            async (hash) => {
              await storage.set({ [kernelActivityKey]: { windowHash, hash } });
            },
          );
          return { hash, windowHash };
        } finally {
          account.pqc.secretKey.fill(0);
        }
      });
      return { ok: true, state: await vault.status(), kernelActivity: payment };
    } finally {
      signing = false;
    }
  }
  if (request.type === "kernel.receipt") {
    const state = await vault.status();
    const saved = (await storage.get(kernelActivityKey))[kernelActivityKey] as
      KernelActivity | undefined;
    if (!saved || state !== "unlocked") return { ok: true, state };
    if (!saved.hash || signing) return { ok: true, state, kernelActivity: saved };
    const result = await readKernelReceipt(saved.hash);
    const next: KernelActivity =
      result.status === "VALID"
        ? {
            ...saved,
            outcome: result.receipt.outcome,
            receiptId: result.receiptId,
            ...(result.receipt.reasonCode ? { reason: result.receipt.reasonCode } : {}),
          }
        : { ...saved, outcome: result.status, reason: result.reason };
    if (
      !signing &&
      ((await storage.get(kernelActivityKey))[kernelActivityKey] as KernelActivity | undefined)
        ?.hash === saved.hash
    )
      await storage.set({ [kernelActivityKey]: next });
    return { ok: true, state, kernelActivity: next };
  }
  if (
    request.type === "site.status" ||
    request.type === "site.approve" ||
    request.type === "site.revoke"
  ) {
    const state = await vault.status();
    if (request.type === "site.approve") {
      if (state !== "unlocked") throw new Error("Vault locked. Unlock it to continue.");
      if ((await siteAccess.status()) === "pending") await agentAccess.revoke();
      await siteAccess.approve();
    }
    if (request.type === "site.revoke") {
      await siteAccess.revoke();
      await agentAccess.revoke();
    }
    return { ok: true, state, site: { origin: demoOrigin, status: await siteAccess.status() } };
  }
  if (
    request.type === "agent.status" ||
    request.type === "agent.issue" ||
    request.type === "agent.revoke"
  ) {
    if (request.type === "agent.issue")
      await agentAccess.issue(request.recipient, request.maxAmountUqor);
    if (request.type === "agent.revoke") await agentAccess.revoke();
    const agent = await agentAccess.status();
    const state = await vault.status();
    return { ok: true, state, agent: state === "unlocked" ? (agent ?? null) : null };
  }
  if (request.type === "agent.open" || request.type === "agent.decline") {
    if (request.type === "agent.open") {
      await agentAccess.pendingProposal(request.id);
      await openPayment(request.id).catch(() => {
        throw new Error("Could not open the payment window.");
      });
    } else {
      await agentAccess.decline(request.id);
      if (approval?.agentId === request.id) approval = undefined;
    }
    return { ok: true, state: await vault.status() };
  }
  if (request.type === "wallet.cancel") approval = undefined;
  if (request.type === "vault.lock") {
    approval = undefined;
    kernelApproval = undefined;
    vault.lock();
  }
  if (request.type === "vault.unlock") {
    approval = undefined;
    kernelApproval = undefined;
    await vault.unlock(request.password);
  }
  if (request.type === "vault.create" || request.type === "vault.import") {
    if ((await vault.status()) !== "empty") throw new Error("A vault already exists.");
    const { mnemonic, account } = await createOrImport(
      request.type === "vault.import" ? request.phrase : undefined,
    );
    const bytes = new TextEncoder().encode(mnemonic);
    try {
      await vault.initialize(request.password, bytes);
      return {
        ok: true,
        state: "locked",
        address: account.cosmos,
        ...(request.type === "vault.create" ? { phrase: mnemonic } : {}),
      };
    } finally {
      bytes.fill(0);
      account.pqc.secretKey.fill(0);
    }
  }
  if (request.type === "wallet.read") {
    return vault.use(async (bytes, active) => {
      const { account } = await createOrImport(new TextDecoder().decode(bytes));
      try {
        const live = await readWallet(account).catch(() => undefined);
        active();
        return { ok: true, state: "unlocked", address: account.cosmos, ...live };
      } finally {
        account.pqc.secretKey.fill(0);
      }
    });
  }
  if (request.type === "wallet.preview" || request.type === "agent.review") {
    if (signing || (await activity())?.status === "pending")
      throw new Error("Check the pending transaction first.");
    const proposal =
      request.type === "agent.review" ? await agentAccess.pendingProposal(request.id) : undefined;
    const action: NativeAction =
      request.type === "wallet.preview" ? request.action : { kind: "send", ...proposal!.proposal };
    return vault.use(async (bytes, active) => {
      const { account } = await createOrImport(new TextDecoder().decode(bytes));
      try {
        if (proposal && proposal.owner !== account.cosmos)
          throw new Error("Payment proposal belongs to another wallet.");
        if (action.kind === "send") decodeManualSend(action, account.cosmos);
        const live = await readWallet(account);
        const target = action.kind === "register" ? "not-enrolled" : "verified";
        if (live.pq !== target)
          throw new Error("Post-quantum account status does not allow this action.");
        active();
        approval = {
          id: proposal?.id ?? crypto.randomUUID(),
          action,
          deadline: Math.min(Date.now() + 60_000, proposal?.expiresAt ?? Infinity),
          ...(proposal ? { agentId: proposal.id } : {}),
        };
        return {
          ok: true,
          state: "unlocked",
          preview: {
            id: approval.id,
            action: approval.action,
            feeUqor,
            chainId: "qorechain-diana",
            ...(proposal ? { origin: proposal.origin } : {}),
          },
        };
      } finally {
        account.pqc.secretKey.fill(0);
      }
    });
  }
  if (request.type === "wallet.confirm" || request.type === "agent.confirm") {
    const approved = approval;
    if (
      signing ||
      !approved ||
      approved.id !== request.id ||
      approved.deadline <= Date.now() ||
      Boolean(approved.agentId) !== (request.type === "agent.confirm")
    )
      throw new Error("Payment review has expired. Review it again.");
    approval = undefined;
    signing = true;
    try {
      if ((await activity())?.status === "pending")
        throw new Error("Check the pending transaction first.");
      return await vault.use(async (bytes, active) => {
        const { account } = await createOrImport(new TextDecoder().decode(bytes));
        try {
          const assertReviewActive = () => {
            active();
            if (approved.deadline <= Date.now()) throw new Error("Payment review has expired.");
          };
          const tx = await prepareNativeTransaction(account, approved.action, async () => {
            assertReviewActive();
            if (approved.agentId) {
              await agentAccess.consume(approved.agentId, account.cosmos);
              assertReviewActive();
            }
          });
          assertReviewActive();
          const pending: Activity = {
            hash: tx.hash,
            kind: approved.action.kind,
            status: "pending",
          };
          await storage.set({ [activityKey]: pending });
          try {
            assertReviewActive();
          } catch (error) {
            await storage.remove(activityKey);
            throw error;
          }
          try {
            const result = await broadcast(tx.bytes, tx.hash, assertReviewActive);
            if (result === "rejected") {
              const rejected: Activity = { ...pending, status: "rejected" };
              await storage.set({ [activityKey]: rejected });
              return { ok: true, state: await vault.status(), activity: rejected };
            }
          } catch {
            /* Submission may have reached Diana. Keep the hash for recovery. */
          }
          return { ok: true, state: await vault.status(), activity: pending };
        } finally {
          account.pqc.secretKey.fill(0);
        }
      });
    } finally {
      signing = false;
    }
  }
  if (request.type === "wallet.receipt") {
    const saved = await activity();
    if (saved && saved.status === "pending" && !signing) {
      const proof = await readReceipt(saved.hash, saved.kind);
      const next = { ...saved, ...proof };
      await storage.set({ [activityKey]: next });
      return { ok: true, state: await vault.status(), activity: next };
    }
  }
  const saved = await activity();
  return { ok: true, state: await vault.status(), ...(saved ? { activity: saved } : {}) };
}

chrome.runtime.onMessage.addListener((request, sender, respond) => {
  if (isDemoAccountRequest(request, sender, chrome.runtime.id)) {
    void restricted.then((ready) => {
      if (!ready) return respond({ ok: false, reason: "STORAGE_UNAVAILABLE" });
      return siteAccess
        .connect(request.type === "qorebound.connect")
        .then(respond, () => respond({ ok: false, reason: "UNAVAILABLE" }));
    });
    return true;
  }
  if (
    isDemoSender(sender, chrome.runtime.id) &&
    request &&
    typeof request === "object" &&
    Object.keys(request).length === 3 &&
    "type" in request &&
    request.type === "qorebound.propose" &&
    "capabilityId" in request &&
    typeof request.capabilityId === "string" &&
    /^[a-f0-9-]{36}$/.test(request.capabilityId) &&
    "transaction" in request
  ) {
    const { capabilityId, transaction } = request;
    void restricted.then(async (ready) => {
      if (!ready) return respond({ ok: false, reason: "UNAVAILABLE" });
      try {
        await agentAccess.propose(capabilityId, demoOrigin, transaction);
      } catch {
        return respond({ ok: false, reason: "PROPOSAL_REJECTED" });
      }
      const windowOpened = await openPayment(capabilityId).then(
        () => true,
        () => false,
      );
      respond({ ok: true, proposal: "AWAITING_REVIEW", windowOpened });
    });
    return true;
  }
  if (!isVaultRequest(request)) return;
  const fromPopup = isTrustedVaultSender(
    sender.id ?? "",
    chrome.runtime.id,
    sender.url ?? "",
    popup,
  );
  const fromSettings = isTrustedVaultSender(
    sender.id ?? "",
    chrome.runtime.id,
    sender.url ?? "",
    popup + "#settings",
  );
  const fromSitePopup = isTrustedVaultSender(
    sender.id ?? "",
    chrome.runtime.id,
    sender.url ?? "",
    sitePopup,
  );
  const paymentId = sender.url?.startsWith(paymentPopupPrefix)
    ? sender.url.slice(paymentPopupPrefix.length)
    : undefined;
  const fromPayment =
    sender.id === chrome.runtime.id && paymentId && /^[a-f0-9-]{36}$/.test(paymentId);
  const isPaymentAction =
    request.type === "agent.review" ||
    request.type === "agent.confirm" ||
    request.type === "agent.decline";
  if (isPaymentAction) {
    if (!fromPayment || request.id !== paymentId) return;
  } else if (
    !fromPopup &&
    !fromSettings &&
    !(fromSitePopup && sitePopupRequests.has(request.type)) &&
    !(
      fromPayment &&
      (request.type === "vault.status" ||
        request.type === "vault.unlock" ||
        request.type === "wallet.receipt")
    )
  )
    return;
  void route(request).then(respond, (error: unknown) =>
    respond({
      ok: false,
      reason:
        error instanceof KernelPaymentError ||
        (error instanceof Error && publicErrors.has(error.message))
          ? error.message
          : "Wallet action failed. Check your input and Diana connectivity.",
    }),
  );
  return true;
});
