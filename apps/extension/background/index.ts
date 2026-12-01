import {
  isTrustedVaultSender,
  isVaultRequest,
} from "../../../packages/shared-types/src/vault-messages.js";
import { chrome } from "../chrome.js";
import { demoOrigin, isDemoAccountRequest, isDemoSender } from "./site-access.js";
import { createWalletManager } from "./accounts.js";
import { walletFailure } from "./wallet.js";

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
const { route, withWallet } = createWalletManager({
  storage,
  openPayment,
  openSite: () =>
    chrome.windows.create({
      url: sitePopup,
      type: "popup",
      focused: true,
      width: 410,
      height: 520,
    }),
});

chrome.runtime.onMessage.addListener((request, sender, respond) => {
  if (isDemoAccountRequest(request, sender, chrome.runtime.id)) {
    void restricted.then((ready) => {
      if (!ready) return respond({ ok: false, reason: "STORAGE_UNAVAILABLE" });
      return withWallet(({ siteAccess }) =>
        siteAccess.connect(request.type === "qorebound.connect"),
      ).then(respond, () => respond({ ok: false, reason: "UNAVAILABLE" }));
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
        await withWallet(({ agentAccess }) =>
          agentAccess.propose(capabilityId, demoOrigin, transaction),
        );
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
  void restricted
    .then((ready) => {
      if (!ready) throw new Error("Local extension storage is unavailable.");
      return route(request);
    })
    .then(respond, (error: unknown) => respond(walletFailure(error)));
  return true;
});
