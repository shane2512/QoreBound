/// <reference lib="dom" />
export {};

type Provider = {
  request(args: { method: string; params?: readonly unknown[] }): Promise<unknown>;
  on?(event: string, listener: () => void): void;
};
type Rule = {
  owner: string;
  recipient: string;
  agent: string;
  id: string;
  commitment: string;
  amount: string;
  cap: string;
  decimals: number;
  expiry: number;
  allowance: string;
  balance: string;
  created: boolean;
  revoked: boolean;
  executed: boolean;
  expired: boolean;
};
type Receipt = {
  status: "VALID" | "INVALID" | "INCOMPLETE_EVIDENCE";
  receiptId?: string;
  anchor?: string;
  exportHash?: string;
  receipt?: {
    txHash: string;
    outcome: "EXECUTED" | "REJECTED";
    reasonCode: string | null;
    blockRef: { height: number };
    policyId: string;
  };
};
type PaymentFile = {
  salt: string;
  policy: {
    owner: string;
    recipient: string;
    agentIdentity: string;
    asset: string;
    maxAmount: string;
    startTime: number;
    expiry: number;
  };
  encrypted: { ciphertext: string; commitment: string };
  submission: string;
};
type View = "payments" | "activity" | "protection";
type Operation = "create" | "approve" | "submit" | "revoke" | "clear";

const app = document.querySelector<HTMLElement>("#app")!;
const addressPattern = /^0x[0-9a-fA-F]{40}$/;
const hashPattern = /^0x[0-9a-fA-F]{64}$/;
const dataPattern = /^0x(?:[0-9a-fA-F]{2})+$/;
const short = (value: string) => value.slice(0, 8) + "…" + value.slice(-4);
const escape = (value: string) =>
  value.replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!,
  );
let wallet: Provider | undefined;
let owner = "";
let walletChain = "";
let balance = "";
let file: PaymentFile | undefined;
let rule: Rule | undefined;
let view: View = "payments";
let busy = false;
let error = "";
let message = "";
let walletSession = 0;
let pending: { hash: string; operation: Operation } | undefined;
let lastHash = "";
let lastBlock: number | undefined;
let receipt: Receipt | undefined;

try {
  const stored = JSON.parse(window.sessionStorage.getItem("bound-pending") ?? "null");
  if (
    typeof stored?.hash === "string" &&
    hashPattern.test(stored.hash) &&
    ["create", "approve", "submit", "revoke", "clear"].includes(stored.operation)
  )
    pending = stored;
} catch {
  // Wallet activity remains available if browser storage is disabled.
}

function savePending(transaction?: typeof pending) {
  pending = transaction;
  try {
    if (transaction) window.sessionStorage.setItem("bound-pending", JSON.stringify(transaction));
    else window.sessionStorage.removeItem("bound-pending");
  } catch {
    // Keep the pending transaction in memory.
  }
}

function action(label: string, type: string, secondary = false) {
  return `<button class="button ${secondary ? "secondary" : ""}" type="button" data-action="${type}" ${busy ? "disabled" : ""}>${label}</button>`;
}
function status(label: string, color = "blue") {
  return `<span class="badge ${color}">${label}</span>`;
}
function card(contents: string) {
  return `<section class="card">${contents}</section>`;
}
function tokenAmount(value: string, decimals: number) {
  const digits = value.padStart(decimals + 1, "0");
  if (decimals === 0) return digits + " fUSD";
  const fraction = digits.slice(-decimals).replace(/0+$/, "");
  return digits.slice(0, -decimals) + (fraction ? "." + fraction : "") + " fUSD";
}
function heading(title: string, description: string) {
  return `<header class="heading"><h1 tabindex="-1">${title}</h1><p>${description}</p></header>`;
}
function walletCard() {
  if (!owner)
    return card(
      `<h2>Connect your wallet</h2><p>Use QoreX on Diana to pay with test tokens. Every transaction needs your approval.</p>${action("Connect QoreX", "connect")}`,
    );
  if (walletChain !== "0x2648")
    return card(
      `<h2>Switch to Diana</h2><p>Choose Diana testnet in QoreX, then reconnect. No payment actions are available on this network.</p>${action("Reconnect QoreX", "connect")}`,
    );
  return card(`<div class="split"><h2>QoreX account</h2>${status("Diana testnet", "green")}</div>
    <p><code>${short(owner)}</code> · ${escape(balance)}</p><div class="actions">${action("Copy wallet address", "copy", true)}${action("Disconnect from Bound", "disconnect", true)}</div>`);
}
function paymentCard() {
  if (!owner || walletChain !== "0x2648") return "";
  if (!rule)
    return card(`<h2>Open a sealed bill</h2><p>Import the payment file your Bound agent prepared for this wallet.</p>
    <label>Bound payment file<input type="file" id="bill" accept=".json,application/json" ${busy || pending ? "disabled" : ""}></label>
    <details class="evidence"><summary>How do I prepare a bill?</summary><p>In the Bound agent client run <code>npm run payment:prepare -- &lt;owner&gt; &lt;recipient&gt; &lt;amount&gt; &lt;cap&gt; &lt;file.json&gt;</code>. Import the resulting sealed file here.</p></details>`);
  const label = rule.revoked
    ? "Revoked"
    : rule.executed
      ? "Executed on Diana"
      : rule.expired
        ? "Expired"
        : rule.created
          ? "Active on Diana"
          : "Awaiting wallet approval";
  return card(`<div class="split"><h2>Review bill payment</h2>${status(label, rule.executed ? "green" : "blue")}</div>
    <p class="amount">${tokenAmount(rule.amount, rule.decimals)}</p>
    <dl class="pairs"><div><dt>Approved recipient</dt><dd><code>${short(rule.recipient)}</code></dd></div>
    <div><dt>Maximum payment</dt><dd>${tokenAmount(rule.cap, rule.decimals)}</dd></div>
    <div><dt>Wallet balance</dt><dd>${tokenAmount(rule.balance, rule.decimals)}</dd></div>
    <div><dt>Current allowance to Bound</dt><dd>${tokenAmount(rule.allowance, rule.decimals)}</dd></div>
    <div><dt>Expires</dt><dd>${new Date(rule.expiry * 1000).toLocaleString()}</dd></div></dl>
    <p>One payment, to this recipient. The approval gives the policy kernel exactly the payment amount.</p>
    <details class="evidence"><summary>View protection details</summary><p>The agent sealed this bill and supplied a post-quantum signature. Diana checks the signed request, recipient, maximum, expiry and repeat protection before transferring funds.</p>
    <label>Recipient address</label><code>${escape(rule.recipient)}</code><label>Policy ID</label><code>${escape(rule.id)}</code><label>Bill commitment</label><code>${escape(rule.commitment)}</code></details>
    <div class="actions">${pending ? "" : rule.revoked || rule.executed || rule.expired ? "" : !rule.created ? action("Create protected rule", "create") : rule.allowance === "0" ? action("Approve exact amount", "approve") : rule.allowance === rule.amount ? action("Pay with QoreX", "submit") : ""}
    ${!pending && rule.created && !rule.revoked && !rule.executed ? action("Revoke rule", "revoke", true) : ""}
    ${!pending && rule.allowance !== "0" ? action("Clear payment allowance", "clear", true) : ""}
    ${!pending ? action("Open another bill", "reset", true) : ""}</div>`);
}
function payments() {
  return (
    heading(
      "Pay an approved bill",
      "Use your wallet to review the amount, protect it with a rule, and pay on Diana.",
    ) +
    walletCard() +
    paymentCard()
  );
}
function activity() {
  const outcome =
    receipt?.status === "VALID"
      ? receipt.receipt?.outcome === "EXECUTED"
        ? "Verified payment"
        : "Verified rejection"
      : receipt?.status === "INVALID"
        ? "Verification failed"
        : receipt
          ? "Incomplete evidence"
          : "Check a payment";
  const evidence = receipt?.status === "VALID" ? receipt.receipt : undefined;
  return (
    heading(
      "Payments and receipts",
      "Check a transaction against Diana and the independent receipt registry.",
    ) +
    card(
      `<h2>${outcome}</h2><form id="receipt-form"><label>Payment transaction hash<input name="hash" value="${escape(lastHash)}" pattern="0x[0-9a-fA-F]{64}" required></label><button class="button" ${busy ? "disabled" : ""}>Verify receipt</button></form>
      ${
        evidence
          ? `<p>${status(evidence.outcome === "EXECUTED" ? "Confirmed execution" : "Confirmed rejection", evidence.outcome === "EXECUTED" ? "green" : "red")}</p>
      ${evidence.reasonCode ? `<p>Reason <code>${escape(evidence.reasonCode)}</code></p>` : ""}<p><a href="https://explore.qore.network/block/${evidence.blockRef.height}">Open Diana block ${evidence.blockRef.height}</a></p>
      <details class="evidence"><summary>Technical details</summary><code>${escape(receipt?.receiptId ?? "")}</code><code>${escape(receipt?.anchor ?? "")}</code><code>${escape(receipt?.exportHash ?? "")}</code></details>
      ${action("Export verification", "export", true)}`
          : ""
      }`,
    )
  );
}
function protection() {
  return (
    heading(
      "Your payment protections",
      "The policy lives on Diana and the wallet approves every transaction.",
    ) +
    card(
      `<h2>Amount and recipient checks</h2><p>Diana checks the registered agent's signature, approved wallet, recipient and cap. A used rule cannot pay a second time.</p>`,
    ) +
    card(
      `<h2>Sealed bills and verifiable receipts</h2><p>The Bound agent seals the bill locally. The browser imports the ciphertext and public payment proof. The verifier checks the confirmed transaction against the receipt registry.</p><p><a href="/judge">Inspect the recorded Diana evidence</a></p>`,
    )
  );
}

function render() {
  app.innerHTML = `<div class="shell"><aside class="rail"><a class="brand" href="/"><span aria-hidden="true">B</span>Bound</a>
    <nav aria-label="Main navigation">${(["payments", "activity", "protection"] as const)
      .map(
        (tab) =>
          `<button data-action="${tab}" type="button" ${tab === view ? 'aria-current="page"' : ""}>${{ payments: "Payments", activity: "Receipts", protection: "Protection" }[tab]}</button>`,
      )
      .join("")}</nav><a class="judge-link" href="/judge">Recorded Diana evidence ↗</a></aside>
    <div class="workspace"><header class="topbar"><a class="brand mobile" href="/"><span aria-hidden="true">B</span>Bound</a>${status("Diana testnet")}</header>
    <main id="main" tabindex="-1">${error ? `<p class="message warning" role="alert">${escape(error)}</p>` : ""}
    ${message ? `<p class="message" role="status">${escape(message)}</p>` : ""}
    ${pending ? card(`<h2>Awaiting Diana confirmation</h2><p><code>${escape(pending.hash)}</code></p>${action("Check transaction", "check", true)}`) : ""}
    ${lastBlock === undefined ? "" : `<p><a href="https://explore.qore.network/block/${lastBlock}">Last confirmed transaction block</a></p>`}
    ${{ payments, activity, protection }[view]()}</main></div></div>`;
}
async function handle(work: () => Promise<void>) {
  if (busy) return;
  busy = true;
  error = "";
  render();
  try {
    await work();
  } catch (reason) {
    error =
      reason instanceof Error
        ? reason.message
        : "Unable to complete the request. Check Diana and try again.";
  } finally {
    busy = false;
    render();
  }
}
async function json<T>(path: string, body?: unknown): Promise<T> {
  const response = await fetch(
    path,
    body === undefined
      ? { cache: "no-store" }
      : {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        },
  );
  const result = await response.json();
  if (!response.ok)
    throw new Error(
      typeof result.error === "string" ? result.error : "Diana did not provide a result.",
    );
  return result;
}
function clearWallet() {
  walletSession++;
  owner = walletChain = balance = "";
  rule = file = undefined;
  wallet = undefined;
  render();
}
function discover(): Promise<Provider | undefined> {
  const known = (window as Window & { qorex?: { evm?: Provider } }).qorex?.evm;
  if (typeof known?.request === "function") return Promise.resolve(known);
  return new Promise((resolve) => {
    const finish = (provider?: Provider) => {
      window.removeEventListener("eip6963:announceProvider", announced);
      clearTimeout(timeout);
      resolve(provider);
    };
    function announced(event: Event) {
      const detail = (event as CustomEvent<{ info?: { rdns?: string }; provider?: Provider }>)
        .detail;
      if (
        detail?.info?.rdns === "network.qore.qorex" &&
        typeof detail.provider?.request === "function"
      )
        finish(detail.provider);
    }
    const timeout = setTimeout(finish, 400);
    window.addEventListener("eip6963:announceProvider", announced);
    window.dispatchEvent(new Event("eip6963:requestProvider"));
  });
}
async function connect() {
  const provider = await discover();
  if (!provider)
    throw new Error("QoreX was not found. Open Bound in a browser with QoreX installed.");
  const accounts = await provider.request({ method: "eth_requestAccounts" });
  const account = Array.isArray(accounts) ? accounts[0] : undefined;
  const chain = await provider.request({ method: "eth_chainId" });
  if (typeof account !== "string" || !addressPattern.test(account) || typeof chain !== "string")
    throw new Error("QoreX did not return an account.");
  if (owner && owner.toLowerCase() !== account.toLowerCase()) rule = file = undefined;
  owner = account;
  walletChain = chain.toLowerCase();
  if (wallet !== provider) {
    const session = ++walletSession;
    const changed = () => {
      if (walletSession === session) clearWallet();
    };
    for (const event of ["accountsChanged", "chainChanged", "disconnect"])
      provider.on?.(event, changed);
  }
  wallet = provider;
  if (walletChain !== "0x2648") return;
  const raw = await provider
    .request({ method: "eth_getBalance", params: [owner, "latest"] })
    .catch(() => undefined);
  balance =
    typeof raw === "string" && /^0x[0-9a-f]+$/i.test(raw)
      ? tokenAmount(BigInt(raw).toString(), 18).replace("fUSD", "test QOR")
      : "QOR balance unavailable";
}
function parseFile(value: unknown): PaymentFile {
  const malformed = () =>
    new Error(
      "Choose a Bound payment file containing only a sealed bill and its public authorization.",
    );
  if (!value || typeof value !== "object") throw malformed();
  const data = value as Partial<PaymentFile>;
  const policy = data.policy;
  const encrypted = data.encrypted;
  if (
    !policy ||
    !encrypted ||
    ![policy.owner, policy.recipient, policy.agentIdentity, policy.asset].every(
      (address) => typeof address === "string" && addressPattern.test(address),
    ) ||
    typeof data.salt !== "string" ||
    !hashPattern.test(data.salt) ||
    typeof policy.maxAmount !== "string" ||
    !/^[0-9]{1,78}$/.test(policy.maxAmount) ||
    !Number.isSafeInteger(policy.startTime) ||
    !Number.isSafeInteger(policy.expiry) ||
    typeof encrypted.ciphertext !== "string" ||
    !dataPattern.test(encrypted.ciphertext) ||
    typeof encrypted.commitment !== "string" ||
    !hashPattern.test(encrypted.commitment) ||
    typeof data.submission !== "string" ||
    !dataPattern.test(data.submission)
  )
    throw malformed();
  return {
    salt: data.salt,
    policy: {
      owner: policy.owner,
      recipient: policy.recipient,
      agentIdentity: policy.agentIdentity,
      asset: policy.asset,
      maxAmount: policy.maxAmount,
      startTime: policy.startTime,
      expiry: policy.expiry,
    },
    encrypted: { ciphertext: encrypted.ciphertext, commitment: encrypted.commitment },
    submission: data.submission,
  };
}
async function refresh() {
  if (file && owner) {
    const result = await json<{ status: Rule }>("/api/payment", {
      operation: "status",
      owner,
      file,
    });
    rule = result.status;
  }
}
async function checkTransaction() {
  if (!pending) return;
  const result = await json<{ status: "success" | "reverted" | "pending"; block?: number }>(
    "/api/transaction/" + pending.hash,
  );
  if (result.status === "pending") {
    message =
      "Diana has not returned confirmation. Check this transaction before attempting another.";
    return;
  }
  const { hash, operation } = pending;
  savePending();
  lastBlock = result.block;
  if (result.status === "reverted")
    throw new Error("Diana reverted this transaction. Check the rule and wallet before retrying.");
  message = "Transaction confirmed on Diana.";
  if (operation === "submit") {
    lastHash = hash;
    receipt = await json<Receipt>("/api/receipt/" + hash);
    if (rule && receipt.status === "VALID" && receipt.receipt?.policyId !== rule.id)
      throw new Error("The receipt did not match the current rule.");
    view = "activity";
  }
  await refresh();
}
async function send(operation: Operation) {
  if (pending || !file || !wallet || !owner)
    throw new Error("Connect the rule owner and complete any pending transaction first.");
  const provider = wallet;
  const signer = owner;
  const result = await json<{ transaction: { from: string; to: string; data: string } }>(
    "/api/payment",
    { operation, owner, file },
  );
  const active = await provider.request({ method: "eth_accounts" });
  const chain = await provider.request({ method: "eth_chainId" });
  if (
    chain !== "0x2648" ||
    !Array.isArray(active) ||
    typeof active[0] !== "string" ||
    active[0].toLowerCase() !== signer.toLowerCase() ||
    owner !== signer
  )
    throw new Error("Reconnect the rule owner's QoreX wallet on Diana.");
  const transaction = result.transaction;
  if (
    transaction.from.toLowerCase() !== signer.toLowerCase() ||
    !addressPattern.test(transaction.to) ||
    !dataPattern.test(transaction.data)
  )
    throw new Error("Invalid transaction preparation.");
  const txHash = await provider.request({ method: "eth_sendTransaction", params: [transaction] });
  if (typeof txHash !== "string" || !hashPattern.test(txHash))
    throw new Error("QoreX did not return a valid hash. Check wallet activity before retrying.");
  savePending({ hash: txHash, operation });
  message = "Submitted through QoreX. Waiting for Diana confirmation.";
  await checkTransaction();
}

app.addEventListener("click", (event) => {
  if (!(event.target instanceof Element)) return;
  const type = event.target.closest<HTMLButtonElement>("button[data-action]")?.dataset.action;
  if (type === "payments" || type === "activity" || type === "protection") {
    view = type;
    render();
    return;
  }
  if (type === "connect") void handle(connect);
  if (type === "disconnect") clearWallet();
  if (type === "copy")
    void handle(async () => {
      await navigator.clipboard.writeText(owner);
      message = "Wallet address copied.";
    });
  if (type === "reset" && !pending) {
    file = rule = undefined;
    message = error = "";
    render();
  }
  if (type === "check") void handle(checkTransaction);
  if (
    type === "create" ||
    type === "approve" ||
    type === "submit" ||
    type === "revoke" ||
    type === "clear"
  )
    void handle(() => send(type));
  if (type === "export" && receipt?.status === "VALID") {
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(receipt, null, 2)], { type: "application/json" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = "bound-receipt.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
});
app.addEventListener("change", (event) => {
  if (
    !(event.target instanceof HTMLInputElement) ||
    event.target.id !== "bill" ||
    !event.target.files?.[0]
  )
    return;
  const selected = event.target.files[0];
  void handle(async () => {
    if (selected.size > 95000) throw new Error("The payment file is too large.");
    file = parseFile(JSON.parse(await selected.text()));
    await refresh();
  });
});
app.addEventListener("submit", (event) => {
  if (!(event.target instanceof HTMLFormElement) || event.target.id !== "receipt-form") return;
  event.preventDefault();
  const hash = new FormData(event.target).get("hash");
  if (typeof hash !== "string" || !hashPattern.test(hash)) return;
  lastHash = hash;
  void handle(async () => {
    receipt = undefined;
    receipt = await json<Receipt>("/api/receipt/" + hash);
  });
});
render();
