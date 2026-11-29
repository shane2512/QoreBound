# Bound On-Chain Specification

## Goal

Implement the smallest auditable on-chain policy kernel that enforces agent authority and records verifiable execution results on QoreChain testnet.

## Core components

### PolicyAccount

Stores or references:

- owner,
- agent identity,
- policy hash,
- allowed recipient,
- allowed asset,
- maximum amount,
- expiry,
- nonce or execution counter,
- post-quantum verification configuration.

### ReceiptRegistry

Stores compact receipt commitments and emits receipt events.

### Optional MockAsset

Only for local tests if QoreChain testnet assets cannot be used. The demo must use the real testnet asset path where available.

## Required checks

Before execution:

1. Chain ID matches the signed domain.
2. Policy ID exists and is active.
3. Intent policy hash matches stored policy.
4. Intent nonce is unused.
5. Current time is within validity window.
6. Asset matches allowed asset.
7. Recipient matches allowed recipient.
8. Amount is positive and within maximum.
9. Execution count and budget remain available.
10. Required post-quantum authorization verifies.
11. The call target is allowlisted.

## Events

Emit events with no plaintext private data:

- `PolicyCreated`
- `IntentAccepted`
- `IntentRejected`
- `PaymentExecuted`
- `ReceiptAnchored`
- `NonceConsumed`

Each event should include policy ID, intent hash, request commitment, outcome and reason code where appropriate.

## Rejection reason codes

Use stable machine-readable codes:

- `INVALID_SIGNATURE`
- `POLICY_NOT_FOUND`
- `POLICY_EXPIRED`
- `INTENT_EXPIRED`
- `NONCE_ALREADY_USED`
- `RECIPIENT_NOT_ALLOWED`
- `ASSET_NOT_ALLOWED`
- `AMOUNT_LIMIT_EXCEEDED`
- `TARGET_NOT_ALLOWED`
- `REQUEST_COMMITMENT_MISMATCH`
- `CLASSICAL_ONLY_AUTHORIZATION`

## Atomicity

The payment and receipt anchoring should be atomic where QoreChain permits. If they cannot be atomic, the receipt must record the exact intermediate state and the verifier must classify incomplete evidence honestly.

## Contract tests

Test at minimum:

- valid payment,
- wrong recipient,
- amount too high,
- wrong asset,
- expired policy,
- expired intent,
- replayed nonce,
- altered request commitment,
- altered policy hash,
- invalid post-quantum signature,
- classical-only signature,
- unauthorized target,
- duplicate receipt.

## Deployment rule

Deploy only to QoreChain testnet. Record contract addresses, compiler version, chain ID and deployment transaction in `DEPLOYMENTS.md`.
