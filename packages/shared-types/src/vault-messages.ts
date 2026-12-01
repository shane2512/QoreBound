export type VaultState = "empty" | "locked" | "unlocked";
export type AgentCapability = {
  id: string;
  origin: string;
  owner: string;
  recipient: string;
  maxAmountUqor: string;
  expiresAt: number;
  proposal?: { recipient: string; amountUqor: string };
};
export type NativeAction =
  { kind: "register" } | { kind: "send"; recipient: string; amountUqor: string };
export type WalletAccount = { id: string; label: string };
export type AccountRequest =
  | { type: "accounts.list" }
  | { type: "accounts.switch"; id: string }
  | { type: "accounts.rename"; id: string; label: string }
  | { type: "accounts.add"; label: string; password: string; phrase?: string }
  | { type: "accounts.reveal"; id: string; password: string; kind: "phrase" | "private-key" };
type WalletRequest =
  | {
      type:
        | "vault.status"
        | "vault.lock"
        | "wallet.read"
        | "wallet.receipt"
        | "wallet.cancel"
        | "site.status"
        | "site.approve"
        | "site.revoke"
        | "agent.status"
        | "agent.revoke"
        | "kernel.receipt";
    }
  | { type: "vault.create" | "vault.unlock"; password: string }
  | { type: "vault.import"; password: string; phrase: string }
  | { type: "agent.issue"; recipient: string; maxAmountUqor: string }
  | { type: "wallet.preview"; action: NativeAction }
  | { type: "wallet.confirm"; id: string }
  | {
      type: "agent.open" | "agent.review" | "agent.confirm" | "agent.decline" | "kernel.confirm";
      id: string;
    }
  | { type: "kernel.preview"; proposal: string };
export type VaultRequest = AccountRequest | (WalletRequest & { accountId?: string });
export type KernelActivity = {
  windowHash: string;
  hash?: `0x${string}`;
  outcome?: "EXECUTED" | "REJECTED" | "INVALID" | "INCOMPLETE_EVIDENCE";
  receiptId?: string;
  reason?: string;
};
export type Activity = {
  hash: string;
  kind: NativeAction["kind"];
  status: "pending" | "confirmed" | "rejected" | "incomplete";
  height?: string;
};
export type VaultReply =
  | { ok: false; reason: string }
  | {
      ok: true;
      state: VaultState;
      phrase?: string;
      address?: string;
      accounts?: { active: string; entries: WalletAccount[] };
      secret?: { kind: "phrase" | "private-key"; value: string };
      balanceUqor?: string;
      pq?: "verified" | "not-enrolled" | "key-mismatch";
      activity?: Activity;
      kernelActivity?: KernelActivity;
      kernelPreview?: {
        id: string;
        recipient: string;
        asset: string;
        owner: string;
        amount: string;
        policyId: string;
        remainingBudget: string;
        windowBlocks: number;
        windowFeeCapUqor: string;
        nativeFeeUqor: string;
      };
      agent?: AgentCapability | null;
      site?: { origin: string; status: "pending" | "approved" | "disconnected" };
      preview?: {
        id: string;
        action: NativeAction;
        feeUqor: string;
        chainId: string;
        origin?: string;
      };
    };

const password = (value: unknown) =>
  typeof value === "string" && value.length >= 12 && value.length <= 1024;
export const walletAccountId = (value: unknown): value is string =>
  typeof value === "string" &&
  (value === "default" || /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(value));
export const walletAccountLabel = (value: unknown): value is string =>
  typeof value === "string" && value.trim().length > 0 && value.length <= 40;

export function isVaultRequest(value: unknown): value is VaultRequest {
  if (!value || typeof value !== "object" || !("type" in value)) return false;
  if ("accountId" in value) {
    const { accountId, ...request } = value;
    return (
      walletAccountId(accountId) &&
      typeof request.type === "string" &&
      !request.type.startsWith("accounts.") &&
      isVaultRequest(request)
    );
  }
  const keys = Object.keys(value).length;
  if (value.type === "accounts.list") return keys === 1;
  if (
    value.type === "accounts.switch" ||
    value.type === "accounts.rename" ||
    value.type === "accounts.reveal"
  ) {
    if (!("id" in value) || !walletAccountId(value.id)) return false;
    if (value.type === "accounts.switch") return keys === 2;
    if (value.type === "accounts.rename")
      return keys === 3 && "label" in value && walletAccountLabel(value.label);
    return (
      keys === 4 &&
      "password" in value &&
      password(value.password) &&
      "kind" in value &&
      (value.kind === "phrase" || value.kind === "private-key")
    );
  }
  if (value.type === "accounts.add") {
    return (
      "label" in value &&
      walletAccountLabel(value.label) &&
      "password" in value &&
      password(value.password) &&
      (keys === 3 ||
        (keys === 4 &&
          "phrase" in value &&
          typeof value.phrase === "string" &&
          value.phrase.length > 0 &&
          value.phrase.length <= 512))
    );
  }
  if (
    value.type === "vault.status" ||
    value.type === "vault.lock" ||
    value.type === "wallet.read" ||
    value.type === "wallet.receipt" ||
    value.type === "wallet.cancel" ||
    value.type === "site.status" ||
    value.type === "site.approve" ||
    value.type === "site.revoke" ||
    value.type === "agent.status" ||
    value.type === "agent.revoke" ||
    value.type === "kernel.receipt"
  )
    return keys === 1;
  if (value.type === "vault.create" || value.type === "vault.unlock")
    return keys === 2 && "password" in value && password(value.password);
  if (value.type === "vault.import")
    return (
      keys === 3 &&
      "password" in value &&
      password(value.password) &&
      "phrase" in value &&
      typeof value.phrase === "string" &&
      value.phrase.length <= 512
    );
  if (
    value.type === "wallet.confirm" ||
    value.type === "agent.open" ||
    value.type === "agent.review" ||
    value.type === "agent.confirm" ||
    value.type === "agent.decline" ||
    value.type === "kernel.confirm"
  )
    return (
      keys === 2 &&
      "id" in value &&
      typeof value.id === "string" &&
      /^[a-f0-9-]{36}$/.test(value.id)
    );
  if (value.type === "kernel.preview")
    return (
      keys === 2 &&
      "proposal" in value &&
      typeof value.proposal === "string" &&
      value.proposal.length <= 14_000
    );
  if (value.type === "agent.issue")
    return (
      keys === 3 &&
      "recipient" in value &&
      typeof value.recipient === "string" &&
      /^qor1[0-9a-z]{38}$/.test(value.recipient) &&
      "maxAmountUqor" in value &&
      typeof value.maxAmountUqor === "string" &&
      /^[1-9]\d{0,18}$/.test(value.maxAmountUqor)
    );
  if (value.type !== "wallet.preview" || keys !== 2 || !("action" in value)) return false;
  const { action } = value;
  if (!action || typeof action !== "object" || !("kind" in action)) return false;
  if (action.kind === "register") return Object.keys(action).length === 1;
  return (
    action.kind === "send" &&
    Object.keys(action).length === 3 &&
    "recipient" in action &&
    typeof action.recipient === "string" &&
    /^qor1[0-9a-z]{38}$/.test(action.recipient) &&
    "amountUqor" in action &&
    typeof action.amountUqor === "string" &&
    /^[1-9]\d{0,18}$/.test(action.amountUqor)
  );
}

export function isTrustedVaultSender(
  id: string,
  extensionId: string,
  url: string,
  popupUrl: string,
) {
  return id === extensionId && url === popupUrl;
}
