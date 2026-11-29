# Bound Architecture

## 1. Purpose

Bound is a proof-carrying AI-agent system for confidential procurement and payment. The system lets an agent act autonomously under a narrow, on-chain policy while keeping the source purchase request encrypted.

## 2. Trust boundaries

### Trusted or user-controlled

- User wallet and QoreX signing flow.
- Client-side cryptographic module.
- On-chain policy/account contract.
- QoreChain consensus and transaction receipts.
- Independent verifier when run from a trusted build.

### Untrusted or partially trusted

- AI model.
- Agent runtime.
- Backend API.
- Tool providers and supplier data.
- Browser UI.
- Classical agent key after simulated compromise.

The core security claim must survive compromise of the AI runtime and classical agent credential. The attacker must not be able to bypass the on-chain policy or forge a valid post-quantum authorization.

## 3. Components

### Dashboard

Responsibilities:

- Connect QoreX.
- Create and display policies.
- Encrypt purchase requests locally.
- Display ciphertext commitment, policy and execution state.
- Show successful and rejected attempts.
- Link to QoreChain explorer transactions.

The dashboard must never display private keys or send plaintext purchase requests to the backend.

### Client cryptography adapter

Responsibilities:

- Generate or retrieve recipient-bound ML-KEM-1024 keys through official QoreChain primitives.
- Bind recipient identity to the encrypted payload.
- Produce a ciphertext commitment.
- Bind the request to policy ID, nonce and expiry.
- Use ML-DSA-87 or the QoreChain-required post-quantum signing flow.

All algorithms and parameters must be confirmed against QoreChain documentation. The adapter must expose an explicit `unsupported` error if the required primitive is unavailable.

### Agent runtime

Responsibilities:

- Read only authorized plaintext in the approved execution boundary.
- Parse the request into a structured proposal.
- Use allowlisted tools.
- Produce a signed intent, never a direct unrestricted transaction.
- Return a reason code and evidence references.

The agent runtime is not the security boundary.

### Policy kernel / smart account

Responsibilities:

- Verify the agent intent.
- Enforce agent identity and post-quantum authorization.
- Check policy hash, nonce, expiry, token, recipient and amount.
- Enforce transaction count and optional daily limits.
- Execute only the permitted call.
- Emit a receipt event for success or rejection.

### Receipt registry

Responsibilities:

- Store a compact receipt hash and policy hash.
- Bind receipt to the QoreChain transaction ID.
- Record outcome, reason code, nonce and timestamp.
- Never store document plaintext.

### Independent verifier

Responsibilities:

- Verify the receipt signature and policy commitment.
- Verify transaction data from QoreChain.
- Check that the receipt corresponds to the claimed policy and request commitment.
- Report `VALID`, `INVALID`, or `INCOMPLETE_EVIDENCE`.

The verifier must not call the AI runtime.

### Attack simulator

Responsibilities:

- Load only a disposable testnet classical key.
- Attempt wrong recipient, over-limit, expired, replayed and wrong-token actions.
- Capture transaction hashes or revert reasons.
- Produce a machine-readable attack report.

## 4. Data flow

1. User creates a policy.
2. Policy hash is deployed or registered on QoreChain.
3. User writes or uploads a purchase request.
4. Client encrypts it with recipient-bound ML-KEM-1024 and computes a commitment.
5. Agent receives only the permitted encrypted/derived data.
6. Agent creates a structured intent containing policy ID, request commitment, recipient, token, amount, nonce and expiry.
7. Agent signs the intent using the approved post-quantum authentication flow.
8. Policy kernel verifies all constraints on-chain.
9. Approved call executes on QoreChain.
10. Receipt registry anchors the result.
11. Independent verifier reconstructs and checks the evidence.

## 5. Required state machine

```text
DRAFT → ENCRYPTED → PROPOSED → VERIFIED → EXECUTED → RECEIPT_VERIFIED
                           ↘ REJECTED
```

Any state transition must be explicit. A UI status must never claim `EXECUTED` without a confirmed QoreChain transaction.

## 6. Design constraints

- One vertical slice is better than many shallow integrations.
- The product must remain useful if the AI model is replaced by a deterministic rules engine.
- Do not use a custom bridge, mixer or rollup in the first implementation.
- Do not claim formal zero-knowledge proof of the model’s reasoning. The system proves authorization and execution facts, not that the AI’s reasoning is correct.
