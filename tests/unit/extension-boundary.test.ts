import { describe, expect, it } from "vitest";
import {
  isTrustedVaultSender,
  isVaultRequest,
} from "../../packages/shared-types/src/vault-messages.js";

describe("extension vault message boundary", () => {
  const popup = "chrome-extension://test/apps/extension/popup/index.html";

  it("restricts the vault to the extension popup identity", () => {
    expect(isTrustedVaultSender("test", "test", popup, popup)).toBe(true);
    expect(isTrustedVaultSender("foreign", "test", popup, popup)).toBe(false);
    expect(isTrustedVaultSender("test", "test", "https://example.com", popup)).toBe(false);
    expect(isTrustedVaultSender("test", "test", popup + "?request=unlock", popup)).toBe(false);
  });

  it("accepts only the two foundation operations with no extra fields", () => {
    expect(isVaultRequest({ type: "vault.status" })).toBe(true);
    expect(isVaultRequest({ type: "vault.lock" })).toBe(true);
    expect(isVaultRequest({ type: "vault.unlock" })).toBe(false);
    expect(isVaultRequest({ type: "vault.status", secret: "fixture" })).toBe(false);
  });
});
