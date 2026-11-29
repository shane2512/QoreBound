# Bound Product Specification

## Product name

**Bound — Verifiable autonomy for private payments.**

## One-sentence pitch

Bound lets an AI agent pay confidential invoices autonomously, while QoreChain proves that every action was authorized, policy-compliant and resistant to classical-key compromise.

## Primary user

A finance or operations team that wants automation but cannot give an AI agent unrestricted access to confidential invoices or company funds.

## Primary use case

Confidential supplier payment.

A user creates a payment policy, encrypts an invoice or purchase request, allows an agent to propose a payment, and approves execution only through the on-chain policy kernel.

## Policy fields

- Policy ID.
- Owner address.
- Agent identity.
- Allowed recipient address.
- Allowed token.
- Maximum per-transaction amount.
- Optional daily or total budget.
- Start time.
- Expiry time.
- Maximum number of executions.
- Required authentication mode.
- Request commitment.

## User journey

### A. Connect

The user connects QoreX on QoreChain testnet. The app shows the connected testnet address and network ID.

### B. Create policy

The user enters a recipient, token, amount, expiry and agent identity. The app displays a plain-language policy summary before deployment.

### C. Encrypt request

The user enters an invoice or purchase request. The browser encrypts it locally. The app displays:

- Plaintext never leaves browser.
- ML-KEM-1024 recipient key identifier.
- ML-DSA binding status.
- Ciphertext commitment.

### D. Agent proposal

The agent produces a structured proposal, not an unrestricted transaction. The app shows the proposed amount, recipient, policy ID, nonce and expiry.

### E. Execute

The policy kernel verifies and executes the permitted transfer. The user sees a QoreChain transaction link.

### F. Verify

The app runs the independent verifier. It displays a green receipt only after all checks pass.

### G. Attack mode

The user switches to attack mode. The app tries a stolen-classical-key action, wrong recipient, over-limit amount, replay and expired intent. Each attempt is visibly rejected.

## UX principles

- Make cryptographic facts understandable without hiding them.
- Show ciphertext and commitments, not fake “encrypted” labels.
- Show every rejection reason.
- Make the happy path less visually important than the attack path.
- Never use invented transaction hashes.
- Every external claim links to source code, a test or a transaction.

## Success metrics for the hackathon

- A new evaluator can complete a valid flow in under three minutes.
- A new evaluator can trigger the attack demo in under one minute.
- A verifier can reproduce the receipt from the repository and QoreChain.
- Every required category feature is visible in code and in the video.
