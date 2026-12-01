/// <reference lib="dom" />
import { chrome } from "../chrome.js";

const origin = "http://127.0.0.1:4173";
if (window.top === window && location.href === origin + "/demo-dapp") {
  window.addEventListener("message", async (event: MessageEvent<unknown>) => {
    if (event.source !== window || event.origin !== origin) return;
    const message = event.data;
    if (
      !message ||
      typeof message !== "object" ||
      !("type" in message) ||
      !("id" in message) ||
      typeof message.id !== "string" ||
      !/^[a-f0-9-]{36}$/.test(message.id)
    )
      return;
    const id = message.id;
    try {
      let reply;
      if (
        message.type === "qorebound.connect.request" ||
        message.type === "qorebound.connect.poll"
      ) {
        reply = await chrome.runtime.sendMessage({
          type:
            message.type === "qorebound.connect.request"
              ? "qorebound.connect"
              : "qorebound.connect.status",
        });
      } else if (
        message.type === "qorebound.proposal.request" &&
        "capabilityId" in message &&
        typeof message.capabilityId === "string" &&
        /^[a-f0-9-]{36}$/.test(message.capabilityId) &&
        "transaction" in message
      ) {
        reply = await chrome.runtime.sendMessage({
          type: "qorebound.propose",
          capabilityId: message.capabilityId,
          transaction: message.transaction,
        });
      } else {
        return;
      }
      window.postMessage(
        {
          type: "qorebound.connect.reply",
          id,
          reply: reply ?? { ok: false, reason: "NO_WALLET_REPLY" },
        },
        origin,
      );
    } catch (error) {
      const reason =
        error instanceof Error && error.message.includes("Extension context invalidated")
          ? "RELOAD"
          : "NO_WALLET_REPLY";
      window.postMessage(
        { type: "qorebound.connect.reply", id, reply: { ok: false, reason } },
        origin,
      );
    }
  });
}
