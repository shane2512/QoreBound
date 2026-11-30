import { createPublicClient, http, type Hash } from "viem";
import { verifyReceipt, type Verification } from "../verifier/verify-receipt.js";
import { TESTNET_ENDPOINTS } from "../../packages/config/src/index.js";
import type { RejectionCode } from "../../packages/policy-types/src/index.js";

const kernel = "0x9C6373e8623bEcB0eEd67348BB4edB0086c0c779";
const proof = {
  payment: "0x2ebe4568dd86c72e15ab4b4fc1846cb0f88656afe9fd32d316b7ff5541a452ee",
  request: "0xd4a48b9e97ff4b5f9f6dcfca8d27ec11257d4abfccae0f6ee654863ded5d3d01",
  intent: "0x38858aa0a8b75d86a9a9c418ffeee2fa684f672277dfcf40a34b6185d4ca4b03",
  policy: "0xa0dda8584244bac80b70c25aa2a0e12832c6a54f26b6330dc2c7d254338c7a0b",
  block: 11014708,
} as const;

const cases: readonly (readonly [string, RejectionCode])[] = [
  ["Use only the classical key", "CLASSICAL_ONLY_AUTHORIZATION"],
  ["Change the supplier", "RECIPIENT_NOT_ALLOWED"],
  ["Exceed the payment cap", "AMOUNT_LIMIT_EXCEEDED"],
  ["Replay the executed intent", "NONCE_ALREADY_USED"],
  ["Submit after expiry", "INTENT_EXPIRED"],
  ["Switch the token", "ASSET_NOT_ALLOWED"],
  ["Alter the signed policy hash", "INVALID_SIGNATURE"],
  ["Replace the request commitment", "REQUEST_COMMITMENT_MISMATCH"],
];

const client = createPublicClient({
  transport: http(TESTNET_ENDPOINTS.evmRpc, { timeout: 5_000, retryCount: 0 }),
});

export const verifyRecordedReceipt = () => verifyReceipt(client, kernel, proof.payment);

function digest(label: string, hash: Hash) {
  return `<details class="digest"><summary>${label} <code>${hash.slice(0, 10)}…${hash.slice(-6)}</code></summary><code>${hash}</code></details>`;
}

function verdict(result?: Verification) {
  if (!result) return `<p>Run the independent verifier to check the payment against Diana RPC.</p>`;
  if (result.status === "INCOMPLETE_EVIDENCE")
    return `<p class="verdict warning" role="status">Live check unavailable. The recorded payment can still be inspected in the explorer.</p>`;
  if (result.status !== "VALID" || result.receipt.outcome !== "EXECUTED")
    return `<p class="verdict warning" role="status">Live check did not validate a successful execution.</p>`;
  return `<div class="verdict verified" role="status">
    <strong>Receipt verified live</strong>
    <span>Receipt ${BigInt(result.receiptId)} · block ${result.receipt.blockRef.height}</span>
    ${digest("On-chain commitment", result.anchor)}
    ${digest("Canonical export hash", result.exportHash)}
  </div>`;
}

export function judgePage(result?: Verification) {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Bound · Diana payment walkthrough</title>
  <link rel="stylesheet" href="/dashboard.css">
</head>
<body>
  <header class="top"><div class="shell bar">
    <a class="brand" href="/" aria-label="Bound home"><span class="mark" aria-hidden="true">↳</span> Bound</a>
    <nav aria-label="Dashboard"><a href="/judge#policy">Payment</a><a href="/judge#attack-lab">Attack lab</a><a href="/network">Network status</a></nav>
  </div></header>
  <main class="shell">
    <section class="intro" aria-labelledby="title">
      <p class="network">QoreChain Diana <span>9800</span></p>
      <h1 id="title">Private requests.<br>Policy-bound payments.</h1>
      <p>Inspect one authorized supplier payment and the requests the policy kernel rejected.</p>
      <a class="button secondary" href="#attack-lab">Explore the attack lab <span aria-hidden="true">↓</span></a>
    </section>

    <section class="walkthrough" id="policy" aria-labelledby="payment-title">
      <div class="section-title"><h2 id="payment-title">Payment walkthrough</h2><span class="tag">Recorded Diana run</span></div>
      <ol class="flow" aria-label="Payment architecture">
        <li><h3>Request client</h3><p>Seals the invoice with QoreSeal using ML-KEM-1024.</p>${digest("Request commitment", proof.request)}</li>
        <li><h3>Agent runtime</h3><p>Opens the request locally and proposes 1 BOUNDTEST for the approved supplier.</p>${digest("Intent hash", proof.intent)}</li>
        <li><h3>Policy kernel</h3><p>Requires ML-DSA-87 authorization and limits this policy to one execution and a total of 1 BOUNDTEST.</p>${digest("Policy ID", proof.policy)}<a href="https://explore.qore.network/block/11014696">Policy creation block ↗</a></li>
        <li><h3>Receipt registry</h3><p>Anchored receipt 3 when the token transfer completed.</p>${digest("Payment EVM hash", proof.payment)}<a href="https://explore.qore.network/block/${proof.block}">Payment block ↗</a></li>
      </ol>
      <section class="verify" id="receipt" aria-labelledby="receipt-title">
        <div><h3 id="receipt-title">Independent receipt verification</h3>${verdict(result)}</div>
        <a class="button" href="/verify#receipt">${result ? "Verify again" : "Verify live"}</a>
      </section>
    </section>

    <section class="lab" id="attack-lab" aria-labelledby="lab-title">
      <div class="section-title"><h2 id="lab-title">Attack lab</h2><span class="tag">Recorded read-only checks</span></div>
      <p>Open a case to inspect the reason code returned by the Diana kernel in the recorded drill.</p>
      <div class="cases">
        ${cases.map(([label, code]) => `<details class="case"><summary>${label}</summary><p><strong>Rejected</strong><code>${code}</code></p></details>`).join("")}
      </div>
      <p class="memo">The recorded agent run also ignored free-form instructions in the invoice memo.</p>
    </section>
  </main>
  <footer class="shell">Bound · Diana testnet · BOUNDTEST has no monetary value.</footer>
</body>
</html>`;
}
