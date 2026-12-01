/// <reference lib="dom" />
import type {
  VaultReply,
  VaultRequest,
} from "../../../packages/shared-types/src/vault-messages.js";
import { chrome } from "../chrome.js";

export const isWebWallet = document.documentElement.dataset.wallet === "web";
export const extensionVersion = isWebWallet ? undefined : chrome.runtime.getManifest?.().version;

let worker: Worker | undefined;
if (isWebWallet) {
  window.addEventListener("pagehide", () => {
    worker?.terminate();
    worker = undefined;
  });
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) location.reload();
  });
}

type Proposal = { type: "web.propose"; id: string; amountUqor: string };

export function walletRequest(request: VaultRequest | Proposal): Promise<VaultReply | undefined> {
  if (!isWebWallet)
    return request.type === "web.propose"
      ? Promise.resolve(undefined)
      : chrome.runtime.sendMessage(request);
  worker ??= new Worker(new URL("./worker.js", import.meta.url), { type: "module" });
  const connection = worker;
  return new Promise((resolve, reject) => {
    const channel = new MessageChannel();
    const disconnect = () => {
      clearTimeout(timeout);
      channel.port1.close();
      connection.removeEventListener("error", fail);
    };
    const fail = () => {
      disconnect();
      reject(
        new Error("The wallet worker did not respond. Reload and check Activity before retrying."),
      );
    };
    const timeout = setTimeout(fail, 65_000);
    connection.addEventListener("error", fail, { once: true });
    channel.port1.onmessage = (event: MessageEvent<VaultReply>) => {
      disconnect();
      resolve(event.data);
    };
    connection.postMessage(request, [channel.port2]);
  });
}
