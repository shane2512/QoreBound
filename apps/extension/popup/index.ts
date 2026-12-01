/// <reference lib="dom.iterable" />
/// <reference lib="dom" />
import type { Activity, VaultReply } from "../../../packages/shared-types/src/vault-messages.js";
import QRCode from "./vendor/qr.min.js";
import { extensionVersion, isWebWallet, walletRequest } from "./transport.js";

const el = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const input = (id: string) => el<HTMLInputElement>(id);
const button = (id: string) => el<HTMLButtonElement>(id);
const siteMode = !isWebWallet && location.search === "?approve=site";
const paymentMatch = isWebWallet
  ? null
  : /^\?approve=payment&id=([a-f0-9-]{36})$/.exec(location.search);
const paymentId = paymentMatch?.[1];
const settingsTab = !location.search && location.hash === "#settings";
const agentDemo = isWebWallet && location.hash === "#agents";
if (settingsTab || isWebWallet) document.body.classList.add("wallet-tab");
const build = extensionVersion;
if (isWebWallet) {
  el("entry-build").textContent = "QoreBound Web Wallet · Diana testnet only";
  el("settings-build").textContent = "This wallet is stored in this browser.";
  el("site").hidden = true;
  el("kernel").hidden = true;
  el("agent").querySelector("p")!.textContent =
    "Give the in-app demo one payment permission, then test an amount against its limit.";
  if (agentDemo) el<HTMLDetailsElement>("agent").open = true;
}
if (build) {
  el("entry-build").textContent = "QoreBound " + build;
  el("settings-build").textContent = "QoreBound " + build;
}
if (siteMode) {
  document.body.classList.add("site-approval");
  document.querySelector("h1")!.textContent = "Site connection";
  el<HTMLDetailsElement>("site").open = true;
}
if (paymentId) {
  document.body.classList.add("site-approval");
  document.querySelector("h1")!.textContent = "Payment request";
  el("site").hidden = true;
  button("decline-payment").hidden = false;
}
type Success = Extract<VaultReply, { ok: true }>;
let current: Success["state"] = "empty";
let previewId = "";
let kernelPreviewId = "";
let reviewedProposal = "";
let webCapabilityId = "";
let webAgentReview = false;
let paymentSubmitted = false;
let busy = false;
let activeAccount = "";
let accountsView: Success["accounts"];
let secretTimer = 0;
let secretAttempt = 0;
const accountsDialog = el<HTMLDialogElement>("accounts-dialog");
const secretsDialog = el<HTMLDialogElement>("secrets-dialog");

function qor(amount: string) {
  const padded = amount.padStart(7, "0");
  const fractional = padded.slice(-6).replace(/0+$/, "");
  return padded.slice(0, -6) + (fractional ? "." + fractional : "") + " QOR";
}
function baseUnits(amount: string) {
  if (!/^\d{1,12}(\.\d{1,6})?$/.test(amount))
    throw new Error("Enter QOR with up to six decimal places.");
  const [whole, part = ""] = amount.split(".");
  const value = BigInt(whole!) * 1_000_000n + BigInt(part.padEnd(6, "0"));
  if (value === 0n) throw new Error("Enter a positive amount.");
  return value.toString();
}
async function send(request: Parameters<typeof walletRequest>[0]) {
  const reply = await walletRequest(
    activeAccount && request.type !== "web.propose" && !request.type.startsWith("accounts.")
      ? ({ ...request, accountId: activeAccount } as Parameters<typeof walletRequest>[0])
      : request,
  );
  if (!reply?.ok) throw new Error(reply?.reason ?? "Wallet connection unavailable.");
  return reply;
}
function drawReceiveCode(address: string) {
  const canvas = el<HTMLCanvasElement>("receive-code");
  const context = canvas.getContext("2d");
  if (!context) return;
  const qr = new QRCode(-1, 0);
  qr.addData(address);
  qr.make();
  const count = qr.getModuleCount();
  const scale = 6;
  canvas.width = canvas.height = (count + 8) * scale;
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = "#17231c";
  for (let row = 0; row < count; row++) {
    for (let column = 0; column < count; column++) {
      if (qr.isDark(row, column))
        context.fillRect((column + 4) * scale, (row + 4) * scale, scale, scale);
    }
  }
  canvas.hidden = false;
}
function showActivity(value: Activity) {
  el("activity").hidden = false;
  el("activity").dataset.state = value.status;
  el("receipt-heading").textContent = {
    confirmed: "Transaction confirmed",
    rejected: "Transaction rejected",
    incomplete: "Receipt incomplete",
    pending: "Awaiting confirmation",
  }[value.status];
  el("outcome").textContent =
    value.status === "confirmed"
      ? value.kind === "send"
        ? "Confirmed · hybrid signature verified"
        : "Key registration confirmed"
      : value.status === "rejected"
        ? "Rejected by Diana"
        : value.status === "incomplete"
          ? "Confirmed block · hybrid proof unavailable"
          : "Awaiting authoritative confirmation";
  el<HTMLAnchorElement>("explorer").href = "https://explore.qore.network/tx/" + value.hash;
  button("check").hidden = value.status !== "pending";
}
function showBalance(value: string) {
  const [, whole, rest] = /^(\d*)(.*)$/.exec(value)!;
  const fraction = document.createElement("span");
  fraction.textContent = rest!;
  el("balance").replaceChildren(whole!, fraction);
}
function showVaultStatus() {
  el("status").textContent = {
    empty: "Set up your testnet wallet.",
    locked: "Wallet locked.",
    unlocked: "Wallet unlocked.",
  }[current];
}
function show(reply: Success) {
  if (reply.accounts) {
    if (activeAccount && activeAccount !== reply.accounts.active) {
      el("recovery-phrase").textContent = "";
      el("recovery").hidden = true;
      el("kernel-activity").hidden = true;
      el("activity").hidden = true;
      input("password").value = "";
      input("agent-recipient").value = "";
      input("agent-amount").value = "";
      input("web-proposal-amount").value = "";
      el<HTMLTextAreaElement>("kernel-data").value = "";
      el("pq").textContent = "Checking Diana registration.";
      reviewedProposal = "";
      secretsDialog.close();
    }
    accountsView = reply.accounts;
    activeAccount = reply.accounts.active;
  }
  if (current !== reply.state) {
    const initialPage = agentDemo ? "Agents" : settingsTab ? "Settings" : "Home";
    navigate(reply.state === "unlocked" ? initialPage : "Home", false);
    onboarding = "welcome";
    if (reply.state !== "unlocked") {
      cancelReview();
      el("receive-code").hidden = true;
      el("address").textContent = "";
      button("copy").disabled = true;
      el("send").hidden = true;
      button("jump-send").hidden = true;
      el("send-status").textContent = "Checking your Diana signing status.";
      button("send-protection").hidden = true;
      button("send-retry").hidden = true;
      button("register").hidden = true;
      input("recipient").value = "";
      input("amount").value = "";
      el("activity").hidden = true;
      el("balance").textContent = "Balance unavailable";
      el("account-name").textContent = "Local wallet";
    }
  }
  current = reply.state;
  if (isWebWallet) button("jump-send").hidden = current !== "unlocked";
  showVaultStatus();
  el("vault-form").hidden = current === "unlocked" || !el("recovery").hidden;
  for (const id of ["create", "import", "unlock"])
    button(id).hidden = id === "unlock" ? current !== "locked" : current !== "empty";
  el("wallet").hidden = current !== "unlocked";
  if (current !== "unlocked") {
    kernelPreviewId = "";
    el("kernel-review").hidden = true;
    el("agent").hidden = true;
    el("web-proposal").hidden = true;
    webCapabilityId = "";
    input("agent-id").value = "";
    el("agent-status").textContent = "";
  }
  if (reply.kernelPreview) {
    const preview = reply.kernelPreview;
    const tokenAmount = (value: string) => {
      const digits = value.padStart(19, "0");
      const tail = digits.slice(-18).replace(/0+$/, "");
      return digits.slice(0, -18) + (tail ? "." + tail : "");
    };
    kernelPreviewId = preview.id;
    el("kernel-preview").textContent =
      `Relay ${tokenAmount(preview.amount)} BOUNDTEST from ${preview.owner} to ${preview.recipient}. Diana testnet. Policy ${preview.policyId}. Remaining budget ${tokenAmount(preview.remainingBudget)} BOUNDTEST. Opens one kernel-only EVM transaction for up to ${preview.windowBlocks} blocks, with ${qor(preview.nativeFeeUqor)} native setup fee and up to ${qor(preview.windowFeeCapUqor)} in EVM fees.`;
    el("kernel-review").hidden = false;
  }
  if (reply.kernelActivity) {
    const saved = reply.kernelActivity;
    const explorerBase = "https://explore.qore.network/tx/";
    el("kernel-activity").hidden = false;
    el<HTMLAnchorElement>("kernel-window-link").href = explorerBase + saved.windowHash;
    const link = el<HTMLAnchorElement>("kernel-tx-link");
    link.hidden = !saved.hash;
    link.href = saved.hash ? explorerBase + saved.hash : "";
    button("kernel-receipt").hidden = !saved.hash;
    el("kernel-outcome").textContent = saved.outcome
      ? `${saved.outcome}${saved.receiptId ? " · on-chain receipt " + saved.receiptId : ""}${saved.reason ? " · " + saved.reason : ""}`
      : saved.hash
        ? "Payment hash saved. Check Diana for confirmation."
        : "Authorization window recorded. No payment transaction recorded.";
  }
  if (siteMode || paymentId) {
    el("wallet").hidden = true;
    el("vault-form").hidden = current !== "locked";
    if (current === "empty")
      el("status").textContent = "Set up your wallet from the toolbar first.";
    if (current === "locked")
      el("status").textContent = paymentId
        ? "Unlock QoreBound to review this payment request."
        : "Unlock QoreBound to share your public address.";
  }
  if (reply.address) {
    button("copy").disabled = false;
    if (current === "unlocked") drawReceiveCode(reply.address);
    el("address").textContent = reply.address;
    el("account-name").textContent = reply.address.slice(0, 7) + "…" + reply.address.slice(-5);
  }
  if (reply.balanceUqor !== undefined) showBalance(qor(reply.balanceUqor));
  else if (reply.address && current === "unlocked")
    el("balance").textContent = "Balance unavailable";
  if (reply.pq === "verified") el("pq").textContent = "ML-DSA-87 key verified on Diana";
  else if (reply.pq === "not-enrolled")
    el("pq").textContent = "Post-quantum key registration required";
  else if (reply.pq === "key-mismatch")
    el("pq").textContent = "Registered key differs. Sending is blocked.";
  else if (reply.address && current === "unlocked")
    el("pq").textContent = "Diana registration status unavailable";
  if (reply.address && current === "unlocked") {
    el("send").hidden = reply.pq !== "verified";
    button("register").hidden = reply.pq !== "not-enrolled";
    if (!isWebWallet) button("jump-send").hidden = el("send").hidden;
    el("send-status").textContent =
      reply.pq === "not-enrolled"
        ? "Register your post-quantum key in Protection before sending QOR."
        : reply.pq === "key-mismatch"
          ? "Your wallet key differs from the key registered on Diana. Check Protection for details."
          : "Diana’s signing status is unavailable. Check again before sending QOR.";
    button("send-protection").hidden = !reply.pq || reply.pq === "verified";
    button("send-retry").hidden = reply.pq !== undefined;
  }
  el("send-unavailable").hidden = !isWebWallet || current !== "unlocked" || !el("send").hidden;
  if (reply.phrase) {
    el("recovery-phrase").replaceChildren(
      ...reply.phrase
        .trim()
        .split(/\s+/)
        .map((word) => {
          const item = document.createElement("li");
          item.textContent = word + " ";
          return item;
        }),
    );
    el("recovery").hidden = false;
    el("vault-form").hidden = true;
  }
  if (reply.activity && !siteMode && current === "unlocked") showActivity(reply.activity);
  if (reply.site) {
    el("agent").hidden = siteMode || current !== "unlocked" || reply.site.status !== "approved";
    el("site-origin").textContent = reply.site.origin;
    el("site-status").textContent = {
      pending: "This site requests your public wallet address.",
      approved: "Address access approved while the wallet is unlocked.",
      disconnected: "No active connection.",
    }[reply.site.status];
    button("site-approve").hidden = reply.site.status !== "pending" || current !== "unlocked";
    button("site-revoke").hidden = reply.site.status === "disconnected";
    button("site-revoke").textContent =
      reply.site.status === "pending" ? "Decline" : "Disconnect site";
    if (reply.site.status === "pending") el<HTMLDetailsElement>("site").open = true;
  }
  if (reply.agent !== undefined) {
    const agent = reply.agent;
    const unexpired = Boolean(agent && Date.now() < agent.expiresAt);
    const available = unexpired && !agent?.proposal;
    el("agent-id-label").hidden = isWebWallet || !available;
    input("agent-id").hidden = isWebWallet || !available;
    if (isWebWallet) {
      el("agent").hidden = current !== "unlocked";
      el("web-proposal").hidden = !available;
      webCapabilityId = available && agent ? agent.id : "";
    }
    input("agent-id").value = available && agent ? agent.id : "";
    el("agent-form").hidden = unexpired;
    button("agent-revoke").hidden = !agent;
    let message = "No proposal capability.";
    reviewedProposal = unexpired && agent?.proposal ? agent.id : "";
    button("agent-open").hidden = !reviewedProposal;
    if (reviewedProposal && agent?.proposal) {
      message =
        "Unsigned proposal to send " +
        qor(agent.proposal.amountUqor) +
        " to " +
        agent.proposal.recipient +
        ". Network: Diana. Wallet fee: 0.1 QOR.";
      el<HTMLDetailsElement>("agent").open = true;
    } else if (available && agent) {
      message =
        "Can propose up to " +
        qor(agent.maxAmountUqor) +
        " to " +
        agent.recipient +
        ". Expires at " +
        new Date(agent.expiresAt).toLocaleTimeString() +
        ".";
    } else if (agent) {
      message = "Capability expired.";
    }
    el("agent-status").textContent = message;
  }
  if (current !== "unlocked") button("site-approve").hidden = true;
  if (reply.preview) {
    previewId = reply.preview.id;
    webAgentReview = isWebWallet && !!reply.preview.origin;
    const action = reply.preview.action;
    el("review-fee").textContent = qor(reply.preview.feeUqor);
    el("review-chain").textContent = reply.preview.chainId;
    el("preview").textContent =
      (reply.preview.origin ? "Requested by " + reply.preview.origin + ". " : "") +
      (action.kind === "register"
        ? "Register your ML-DSA-87 key using the one-time QoreChain bootstrap."
        : "Send " +
          qor(action.amountUqor) +
          " to " +
          action.recipient +
          " with hybrid authorization.") +
      " Fee: " +
      qor(reply.preview.feeUqor) +
      ". Network: " +
      reply.preview.chainId +
      ".";

    button("decline-payment").hidden = true;
    button("cancel").textContent = paymentId ? "Decline" : "Cancel";
  }
  el("empty-activity").hidden = !el("activity").hidden;
  el("agent-help").hidden = !el("agent").hidden;
  if (reply.preview) {
    button("continue-sign").hidden = false;
    button("confirm").hidden = true;
    el("review-title").textContent =
      paymentId || webAgentReview ? "Payment request" : "Review on Diana";
    el("review-stage").textContent =
      paymentId || webAgentReview ? "Incoming request" : "Transaction review";
    el<HTMLDialogElement>("review").showModal();
    button("cancel").focus();
  }
  setEntry();
}
type Page = "Home" | "Send" | "Receive" | "Activity" | "Agents" | "Protection" | "Settings";
let page: Page = "Home";
let onboarding: "welcome" | "create" | "import" = "welcome";

function navigate(next: Page, focus = true) {
  page = next;
  el("copy-result").textContent = "";
  document.body.dataset.view = next;
  for (const panel of document.querySelectorAll<HTMLElement>("[data-page]")) {
    panel.hidden = panel.dataset.page !== page;
  }
  for (const tab of el("dock").querySelectorAll("button")) {
    tab.setAttribute("aria-current", String(tab.dataset.go === page));
  }
  if (focus) {
    const heading = document.querySelector<HTMLElement>('[data-page="' + page + '"] h2');
    if (heading) {
      heading.tabIndex = -1;
      heading.focus();
    }
    window.scrollTo(0, 0);
  }
}

function setEntry() {
  const normal = !siteMode && !paymentId;
  const empty = normal && current === "empty" && el("recovery").hidden;
  el("access").hidden = !empty;
  el("lock-cover").hidden = !normal || current !== "locked" || !el("recovery").hidden;
  el("entry-build").hidden = normal && current === "unlocked";
  document.body.classList.toggle("vault-locked", !el("lock-cover").hidden);
  el("welcome-actions").hidden = onboarding !== "welcome";
  el("access-title").textContent =
    onboarding === "welcome"
      ? "Wallet welcome."
      : onboarding === "create"
        ? "Create wallet."
        : "Import wallet.";
  button("access-back").hidden = !empty || onboarding === "welcome";
  if (empty) {
    el("vault-form").hidden = onboarding === "welcome";
    button("create").hidden = onboarding !== "create";
    button("import").hidden = onboarding !== "import";
    el("phrase-field").hidden = onboarding !== "import";
  }
  if (current !== "empty") el("phrase-field").hidden = true;
  el("dock").hidden = !normal || current !== "unlocked";
  button("accounts-open").hidden =
    !normal || !accountsView?.entries.length || !el("recovery").hidden;
  button("secrets-open").hidden = !normal || current !== "unlocked" || !activeAccount;
  document.body.classList.toggle("home", !el("dock").hidden && page === "Home");
}
for (const choice of document.querySelectorAll<HTMLButtonElement>("[data-access]")) {
  choice.addEventListener("click", () => {
    onboarding = choice.dataset.access === "import" ? "import" : "create";
    setEntry();
    input("password").focus();
  });
}
button("access-back").addEventListener("click", () => {
  onboarding = "welcome";
  input("password").value = "";
  el<HTMLTextAreaElement>("phrase").value = "";
  setEntry();
});
for (const tab of document.querySelectorAll<HTMLButtonElement>("[data-go]")) {
  tab.addEventListener("click", () => {
    navigate(tab.dataset.go as Page);
    setEntry();
  });
}
function recipientStep() {
  el("recipient-step").hidden = false;
  el("amount-step").hidden = true;
  input("recipient").focus();
}
button("jump-send").addEventListener("click", () => {
  navigate("Send");
  setEntry();
  if (!el("send").hidden) recipientStep();
});
button("jump-receive").addEventListener("click", () => {
  navigate("Receive");
  setEntry();
});
button("edit-recipient").addEventListener("click", recipientStep);
function amountStep() {
  const recipient = input("recipient");
  recipient.value = recipient.value.trim();
  recipient.setCustomValidity(
    /^qor1[0-9a-z]{38}$/.test(recipient.value) ? "" : "Enter a Diana address beginning with qor1.",
  );
  if (!recipient.reportValidity()) return;
  el("recipient-step").hidden = true;
  el("amount-step").hidden = false;
  input("amount").focus();
}
button("to-amount").addEventListener("click", amountStep);
input("recipient").addEventListener("input", () => input("recipient").setCustomValidity(""));
input("recipient").addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    event.preventDefault();
    amountStep();
  }
});
for (const key of ["1", "2", "3", "4", "5", "6", "7", "8", "9", ".", "0", "⌫"]) {
  const cell = document.createElement("button");
  cell.type = "button";
  cell.textContent = key === "⌫" ? "←" : key;
  if (key === "⌫") cell.setAttribute("aria-label", "Delete last digit");
  cell.addEventListener("click", () => {
    const field = input("amount");
    if (key === "⌫") field.value = field.value.slice(0, -1);
    else if (field.value.length < 19 && !(key === "." && field.value.includes(".")))
      field.value += key;
  });
  el("keypad").append(cell);
}
if (!siteMode && !paymentId) {
  el("site-slot").append(el("site"));
  el("activity-slot").append(el("activity"));
}
async function work(operation: () => Promise<void>) {
  if (busy) return;
  busy = true;
  document.body.setAttribute("aria-busy", "true");
  el("error").textContent = "";
  try {
    await operation();
  } catch (error) {
    el("error").textContent = error instanceof Error ? error.message : "Wallet action failed.";
    el("error").scrollIntoView({ block: "nearest" });
  } finally {
    el("processing").hidden = true;
    busy = false;
    document.body.removeAttribute("aria-busy");
  }
}
async function refresh() {
  const status =
    !siteMode && !paymentId
      ? await send({ type: "accounts.list" }).catch(() => send({ type: "vault.status" }))
      : await send({ type: "vault.status" });
  show(status);
  if (isWebWallet) {
    if (status.state === "unlocked") {
      show(await send({ type: "agent.status" }));
      show(await send({ type: "wallet.read" }));
    }
    return;
  }
  if (paymentId) {
    button("reload-payment").hidden = true;
    if (!paymentSubmitted && status.state === "unlocked") {
      button("reload-payment").hidden = false;
      show(await send({ type: "agent.review", id: paymentId }));
      button("reload-payment").hidden = true;
    } else if (status.state === "locked") {
      input("password").focus();
    }
    return;
  }
  try {
    const site = await send({ type: "site.status" });
    show(site);
    if (siteMode) {
      if (site.state === "locked") input("password").focus();
      if (site.state === "unlocked" && site.site?.status === "approved") window.close();
    }
  } catch {
    el("site-status").textContent = "Site controls unavailable. Rebuild and reload QoreBound.";
  }
  if (status.state === "unlocked" && !siteMode) {
    show(await send({ type: "agent.status" }));
    show(await send({ type: "wallet.read" }));
    show(await send({ type: "kernel.receipt" }));
  }
}
function showAccounts() {
  const entries = accountsView?.entries ?? [];
  el("accounts-list").replaceChildren(
    ...entries.map((account) => {
      const row = document.createElement("li");
      const option = document.createElement("button");
      option.type = "button";
      option.dataset.account = account.id;
      option.textContent =
        account.id === activeAccount ? account.label + " · Active" : account.label;
      option.disabled = account.id === activeAccount;
      row.append(option);
      return row;
    }),
  );
  el("rename-section").hidden = current !== "unlocked";
  input("account-label").value = entries.find(({ id }) => id === activeAccount)?.label ?? "";
}
async function accountOperation(dialog: HTMLDialogElement, operation: () => Promise<void>) {
  if (busy) return;
  const error = el(dialog === accountsDialog ? "accounts-error" : "secrets-error");
  error.textContent = "";
  busy = true;
  dialog.setAttribute("aria-busy", "true");
  try {
    await operation();
  } catch (failure) {
    if (dialog.open)
      error.textContent = failure instanceof Error ? failure.message : "Wallet action failed.";
  } finally {
    busy = false;
    dialog.removeAttribute("aria-busy");
  }
}
button("accounts-open").addEventListener("click", () => {
  showAccounts();
  el("accounts-error").textContent = "";
  accountsDialog.showModal();
});
el("accounts-list").addEventListener("click", (event) => {
  const id = (event.target as HTMLElement).closest("button")?.dataset.account;
  if (!id) return;
  void accountOperation(accountsDialog, async () => {
    show(await send({ type: "accounts.switch", id }));
    accountsDialog.close();
  });
});
el<HTMLFormElement>("accounts-add").addEventListener("submit", (event) => {
  event.preventDefault();
  void accountOperation(accountsDialog, async () => {
    const password = input("new-account-password").value;
    const phrase = el<HTMLTextAreaElement>("new-account-phrase").value.trim();
    input("new-account-password").value = "";
    el<HTMLTextAreaElement>("new-account-phrase").value = "";
    show(
      await send({
        type: "accounts.add",
        label: input("new-account-label").value.trim(),
        password,
        ...(phrase ? { phrase } : {}),
      }),
    );
    accountsDialog.close();
  });
});
el<HTMLFormElement>("accounts-rename").addEventListener("submit", (event) => {
  event.preventDefault();
  void accountOperation(accountsDialog, async () => {
    show(
      await send({
        type: "accounts.rename",
        id: activeAccount,
        label: input("account-label").value.trim(),
      }),
    );
    showAccounts();
  });
});
accountsDialog.addEventListener("close", () => el<HTMLFormElement>("accounts-add").reset());
function clearSecret() {
  secretAttempt++;
  clearTimeout(secretTimer);
  input("secret-password").value = "";
  el("secret-value").textContent = "";
  el("secret-value").hidden = true;
  el("secrets-error").textContent = "";
}
button("secrets-open").addEventListener("click", () => {
  clearSecret();
  secretsDialog.showModal();
});
secretsDialog.addEventListener("close", clearSecret);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    clearSecret();
    secretsDialog.close();
  }
});
el<HTMLFormElement>("secrets-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const kind = (event.submitter as HTMLButtonElement | null)?.dataset.secret;
  if (kind !== "phrase" && kind !== "private-key") return;
  void accountOperation(secretsDialog, async () => {
    const password = input("secret-password").value;
    clearSecret();
    const attempt = secretAttempt;
    const { secret } = await send({ type: "accounts.reveal", id: activeAccount, kind, password });
    if (!secret || !secretsDialog.open || attempt !== secretAttempt || document.hidden) return;
    el("secret-value").textContent = secret.value;
    el("secret-value").hidden = false;
    secretTimer = window.setTimeout(clearSecret, 30_000);
  });
});
el<HTMLFormElement>("kernel-form").addEventListener("submit", (event) => {
  event.preventDefault();
  void work(async () => {
    kernelPreviewId = "";
    el("kernel-review").hidden = true;
    show(
      await send({
        type: "kernel.preview",
        proposal: el<HTMLTextAreaElement>("kernel-data").value.trim(),
      }),
    );
  });
});
button("kernel-confirm").addEventListener(
  "click",
  () =>
    void work(async () => {
      if (!kernelPreviewId) return;
      const id = kernelPreviewId;
      kernelPreviewId = "";
      el("kernel-review").hidden = true;
      try {
        show(await send({ type: "kernel.confirm", id }));
      } catch (error) {
        show(await send({ type: "kernel.receipt" }));
        throw error;
      }
    }),
);
button("kernel-receipt").addEventListener(
  "click",
  () => void work(async () => show(await send({ type: "kernel.receipt" }))),
);
for (const action of ["approve", "revoke"] as const) {
  button("site-" + action).addEventListener(
    "click",
    () =>
      void work(async () => {
        show(await send({ type: ("site." + action) as `site.${typeof action}` }));
        if (siteMode) window.close();
        else show(await send({ type: "agent.status" }));
      }),
  );
}
el<HTMLFormElement>("agent-form").addEventListener("submit", (event) => {
  event.preventDefault();
  void work(async () => {
    show(
      await send({
        type: "agent.issue",
        recipient: input("agent-recipient").value.trim(),
        maxAmountUqor: baseUnits(input("agent-amount").value.trim()),
      }),
    );
  });
});
button("agent-revoke").addEventListener(
  "click",
  () => void work(async () => show(await send({ type: "agent.revoke" }))),
);
el<HTMLFormElement>("web-proposal").addEventListener("submit", (event) => {
  event.preventDefault();
  if (!webCapabilityId) return;
  void work(async () => {
    show(
      await send({
        type: "web.propose",
        id: webCapabilityId,
        amountUqor: baseUnits(input("web-proposal-amount").value.trim()),
      }),
    );
    input("web-proposal-amount").value = "";
  });
});
button("agent-open").addEventListener(
  "click",
  () =>
    void work(async () => {
      if (isWebWallet) show(await send({ type: "agent.review", id: reviewedProposal }));
      else await send({ type: "agent.open", id: reviewedProposal });
    }),
);
button("reload-payment").addEventListener("click", () => void work(refresh));
function declinePayment() {
  if (!paymentId) return;
  void work(async () => {
    await send({ type: "agent.decline", id: paymentId });
    window.close();
  });
}
button("decline-payment").addEventListener("click", declinePayment);
function cancelReview() {
  previewId = "";
  webAgentReview = false;
  el<HTMLDialogElement>("review").close();
  el("preview").textContent = "";
}
el<HTMLFormElement>("vault-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const kind = (event.submitter as HTMLButtonElement | null)?.dataset.vault;
  if (busy || (kind !== "create" && kind !== "import" && kind !== "unlock")) return;
  const password = input("password").value;
  const phraseField = el<HTMLTextAreaElement>("phrase");
  const phrase = phraseField.value.trim();
  if (kind === "import" && !phrase) {
    el("error").textContent = "Enter your recovery phrase to import a wallet.";
    phraseField.focus();
    return;
  }
  input("password").value = "";
  phraseField.value = "";
  void work(async () => {
    const request =
      kind === "create"
        ? { type: "vault.create" as const, password }
        : kind === "import"
          ? { type: "vault.import" as const, password, phrase }
          : { type: "vault.unlock" as const, password };
    show(await send(request));
    if (kind === "unlock") await refresh();
    else {
      const accounts = await send({ type: "accounts.list" }).catch(() => undefined);
      if (accounts?.accounts) show(accounts);
      if (kind === "import") input("password").focus();
    }
  });
});
el("hide-recovery").addEventListener("click", () => {
  el("recovery-phrase").textContent = "";
  el("recovery").hidden = true;
  el("vault-form").hidden = current === "unlocked";
  setEntry();
});
el("refresh").addEventListener("click", () => void work(refresh));
button("send-retry").addEventListener("click", () => void work(refresh));
el("lock").addEventListener(
  "click",
  () =>
    void work(async () => {
      cancelReview();
      show(await send({ type: "vault.lock" }));
    }),
);
el("copy").addEventListener(
  "click",
  () =>
    void work(async () => {
      const address = el("address").textContent?.trim();
      if (!address)
        throw new Error("Wallet address is unavailable. Refresh the wallet and try again.");
      await navigator.clipboard.writeText(address);
      el("copy-result").textContent = "Address copied.";
    }),
);
el("register").addEventListener(
  "click",
  () =>
    void work(async () =>
      show(await send({ type: "wallet.preview", action: { kind: "register" } })),
    ),
);
el("send").addEventListener("submit", (event) => {
  event.preventDefault();
  void work(async () =>
    show(
      await send({
        type: "wallet.preview",
        action: {
          kind: "send",
          recipient: input("recipient").value.trim(),
          amountUqor: baseUnits(input("amount").value.trim()),
        },
      }),
    ),
  );
});
button("continue-sign").addEventListener("click", () => {
  if (!previewId || busy) return;
  el("review-stage").textContent = "Final approval";
  el("review-title").textContent = "Sign this request?";
  button("continue-sign").hidden = true;
  button("confirm").hidden = false;
  button("cancel").focus();
});
el("confirm").addEventListener(
  "click",
  () =>
    void work(async () => {
      const id = previewId;
      const isAgent = webAgentReview;
      if (!id) return;
      el("processing").hidden = false;
      cancelReview();
      el("status").textContent = "Submitting to Diana…";
      if (!paymentId) {
        try {
          const result = await send({ type: isAgent ? "agent.confirm" : "wallet.confirm", id });
          if (isAgent) show(await send({ type: "agent.status" }));
          navigate("Activity");
          show(result);
        } finally {
          showVaultStatus();
        }
        return;
      }
      try {
        show(await send({ type: "agent.confirm", id }));
        paymentSubmitted = true;
      } catch (error) {
        const status = await send({ type: "vault.status" });
        show(status);
        button("reload-payment").hidden = status.state !== "unlocked";
        button("decline-payment").hidden = false;
        throw error;
      }
    }),
);
el("review").addEventListener("cancel", (event) => {
  event.preventDefault();
  button("cancel").click();
});
el("cancel").addEventListener("click", () => {
  if (busy) return;
  if (paymentId) return declinePayment();
  cancelReview();
  void work(async () => show(await send({ type: "wallet.cancel" })));
});
el("check").addEventListener(
  "click",
  () => void work(async () => show(await send({ type: "wallet.receipt" }))),
);
void work(refresh);
