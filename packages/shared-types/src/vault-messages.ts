export type VaultState = "empty" | "locked" | "unlocked";
export type VaultRequest = { type: "vault.status" | "vault.lock" };
export type VaultReply = { ok: true; state: VaultState } | { ok: false; reason: "UNAVAILABLE" };

export function isVaultRequest(value: unknown): value is VaultRequest {
  return Boolean(
    value &&
    typeof value === "object" &&
    Object.keys(value).length === 1 &&
    "type" in value &&
    (value.type === "vault.status" || value.type === "vault.lock"),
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
