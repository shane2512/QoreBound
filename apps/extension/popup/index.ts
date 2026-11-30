/// <reference lib="dom" />
import type { VaultRequest } from "../../../packages/shared-types/src/vault-messages.js";
import { chrome } from "../chrome.js";

const status = document.querySelector<HTMLElement>("#status")!;
const lock = document.querySelector<HTMLButtonElement>("#lock")!;
async function update(type: VaultRequest["type"]) {
  lock.disabled = true;
  try {
    const reply = await chrome.runtime.sendMessage({ type });
    if (!reply?.ok) throw new Error("Vault unavailable");
    status.textContent = {
      empty: "No vault has been created.",
      locked: "Vault locked.",
      unlocked: "Vault unlocked.",
    }[reply.state];
    lock.disabled = reply.state !== "unlocked";
  } catch {
    status.textContent = "Vault status unavailable. Reopen the extension to retry.";
  }
}
lock.addEventListener("click", () => void update("vault.lock"));
void update("vault.status");
