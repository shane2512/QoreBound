import { EncryptedVault } from "../../../packages/vault/src/index.js";
import {
  isTrustedVaultSender,
  isVaultRequest,
  type VaultReply,
} from "../../../packages/shared-types/src/vault-messages.js";
import { chrome } from "../chrome.js";

const key = "qorebound.vault.v1";
const storage = chrome.storage.local;
const popup = chrome.runtime.getURL("apps/extension/popup/index.html");
const restricted = storage.setAccessLevel({ accessLevel: "TRUSTED_CONTEXTS" }).then(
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

chrome.runtime.onMessage.addListener((request, sender, respond) => {
  if (
    !isTrustedVaultSender(sender.id ?? "", chrome.runtime.id, sender.url ?? "", popup) ||
    !isVaultRequest(request)
  )
    return;
  const reply = async (): Promise<VaultReply> => {
    if (!(await restricted)) return { ok: false, reason: "UNAVAILABLE" };
    if (request.type === "vault.lock") vault.lock();
    return { ok: true, state: await vault.status() };
  };
  void reply().then(respond, () => respond({ ok: false, reason: "UNAVAILABLE" }));
  return true;
});
