/// <reference lib="dom" />
export {};

const form = document.querySelector<HTMLFormElement>("#connect")!;
const status = document.querySelector<HTMLElement>("#connection-status")!;
const proposalStatus = document.querySelector<HTMLElement>("#proposal-status")!;
const origin = "http://127.0.0.1:4173";
const demoUrl = origin + "/demo-dapp";
if (location.href !== demoUrl) {
  document.getElementById("extension-connect")!.hidden = true;
  document.getElementById("web-demo-link")!.hidden = false;
  document.getElementById("demo-title")!.textContent = "Try the agent demo";
  document.getElementById("demo-intro")!.textContent =
    "Set a test payment limit and review requests in the web wallet.";
}
const reconnectKey = "qorebound.resume-address-request";
let address = "";
let proposalId: string | undefined;
let proposalTimeout: ReturnType<typeof setTimeout>;
let pending: string | undefined;
let connectionDeadline = 0;
let timeout: ReturnType<typeof setTimeout>;
let poll: ReturnType<typeof setTimeout>;

function sendRequest(type: "qorebound.connect.request" | "qorebound.connect.poll") {
  if (!pending) return;
  window.postMessage({ type, id: pending }, origin);
  timeout = setTimeout(() => {
    pending = undefined;
    status.textContent = "No reply from QoreBound. Reload the extension, then refresh this tab.";
  }, 5000);
}

let resumed = location.href === demoUrl && sessionStorage.getItem(reconnectKey) === "1";
if (resumed) sessionStorage.removeItem(reconnectKey);

function requestAddress() {
  if (location.href !== demoUrl) {
    status.textContent = "Open the exact local demo page at http://127.0.0.1:4173/demo-dapp.";
    return;
  }
  clearTimeout(timeout);
  clearTimeout(poll);
  pending = crypto.randomUUID();
  connectionDeadline = Date.now() + 120_000;
  status.textContent = "Checking wallet connection.";
  sendRequest("qorebound.connect.request");
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  resumed = false;
  requestAddress();
});

window.addEventListener("message", (event: MessageEvent<unknown>) => {
  if (event.source !== window || event.origin !== origin) return;
  const message = event.data;
  if (
    !message ||
    typeof message !== "object" ||
    !("type" in message) ||
    message.type !== "qorebound.connect.reply" ||
    !("id" in message) ||
    typeof message.id !== "string"
  )
    return;
  const result = "reply" in message ? message.reply : undefined;
  if (message.id === proposalId) {
    clearTimeout(proposalTimeout);
    proposalId = undefined;
    proposalStatus.textContent =
      result &&
      typeof result === "object" &&
      "proposal" in result &&
      result.proposal === "AWAITING_REVIEW"
        ? "windowOpened" in result && result.windowOpened === true
          ? "Review the payment in the QoreBound window. Approve or decline there."
          : "Payment request saved. In QoreBound, open Agent proposal and select Open payment review."
        : "QoreBound declined the proposal. Check the capability, recipient, amount and expiry.";
    return;
  }
  if (message.id !== pending) return;
  clearTimeout(timeout);
  if (
    result &&
    typeof result === "object" &&
    "ok" in result &&
    result.ok === true &&
    "address" in result &&
    typeof result.address === "string"
  ) {
    pending = undefined;
    address = result.address;
    document.querySelector<HTMLElement>("#agent")!.hidden = false;
    status.textContent = "Diana address: " + address;
    return;
  }
  const reason =
    result && typeof result === "object" && "reason" in result ? result.reason : undefined;
  if (reason === "RELOAD" && !resumed) {
    pending = undefined;
    sessionStorage.setItem(reconnectKey, "1");
    location.reload();
    return;
  }
  if (
    (reason === "APPROVAL_REQUIRED" || reason === "WALLET_LOCKED") &&
    Date.now() < connectionDeadline
  ) {
    status.textContent =
      reason === "WALLET_LOCKED"
        ? "Unlock in the QoreBound window. If it didn't open, unlock from the toolbar. This page will update automatically."
        : "Approve in the QoreBound window. If no window opens, use Connected sites in the toolbar.";
    clearTimeout(poll);
    poll = setTimeout(() => sendRequest("qorebound.connect.poll"), 1000);
    return;
  }
  pending = undefined;
  if (
    reason === "DECLINED_OR_EXPIRED" ||
    reason === "APPROVAL_REQUIRED" ||
    reason === "WALLET_LOCKED"
  ) {
    status.textContent = "Connection declined or expired. You can request again.";
  } else if (reason === "STORAGE_UNAVAILABLE") {
    status.textContent =
      "QoreBound could not access secured extension storage. Check the extension's Errors panel in chrome://extensions.";
  } else if (reason === "UNAVAILABLE") {
    status.textContent =
      "QoreBound received the request but could not check the site connection. Open the wallet to check its status.";
  } else {
    status.textContent =
      "The demo cannot reach QoreBound's background worker. Check that QoreBound is enabled and has access to 127.0.0.1.";
  }
});

if (resumed) requestAddress();

document.querySelector<HTMLFormElement>("#proposal")!.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!address || proposalId) return;
  const field = (id: string) => document.querySelector<HTMLInputElement>(id)!.value.trim();
  proposalId = crypto.randomUUID();
  proposalStatus.textContent = "Waiting for QoreBound.";
  window.postMessage(
    {
      type: "qorebound.proposal.request",
      id: proposalId,
      capabilityId: field("#capability"),
      transaction: {
        chainId: "qorechain-diana",
        messages: [
          {
            typeUrl: "/cosmos.bank.v1beta1.MsgSend",
            value: {
              fromAddress: address,
              toAddress: field("#recipient"),
              amount: [{ denom: "uqor", amount: field("#amount") }],
            },
          },
        ],
        fee: { amount: [{ denom: "uqor", amount: "100000" }], gas: "800000" },
      },
    },
    origin,
  );
  proposalTimeout = setTimeout(() => {
    proposalId = undefined;
    proposalStatus.textContent =
      "QoreBound did not reply. Reload the extension, then refresh this tab.";
  }, 5000);
});
