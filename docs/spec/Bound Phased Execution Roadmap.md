# QoreBound Phased Execution Roadmap

This document is mandatory. The coding agent must complete the project in order from **Phase 0** through **Phase N**. A later phase may not be marked complete while an earlier phase is incomplete. Every phase ends with evidence, a review checkpoint and an explicit status update.

## Phase 0 — Understand, verify and freeze scope

### Objective

Confirm the independent-wallet product thesis, inspect the current implementation and official QoreChain SDK, then freeze the smallest honest scope.

### Required work

- Read the full specification pack.
- Read `MIGRATION_STATUS_TEMPLATE.md` and create `MIGRATION_STATUS.md` in the implementation repository.
- Inventory the current dashboard, agent, crypto, policy and frontend code.
- Decide what is kept, refactored or removed for the independent wallet.
- Confirm QoreChain testnet chain IDs, RPC endpoints, wallet flow, SDK versions and official ML-KEM/ML-DSA APIs.
- Identify which requirements are directly supported by QoreChain and which require an adapter.
- Create the repository and public license.
- Create `.env.example` and the secret-handling policy.
- Record technical blockers in `BLOCKERS.md`.

### Exit evidence

- Repository exists.
- SDK and primitive availability report exists.
- Proposed repository tree is approved.
- Migration status identifies every existing component and unresolved risk.
- No unsupported cryptographic claim is present.
- Agent returns a short scope decision before writing feature code.

## Phase 1 — Wallet foundation

### Objective

Create a clean, reproducible browser-extension foundation and local encrypted-vault boundary.

### Required work

- Configure package manager, TypeScript, linting, formatting and test runner.
- Add the repository structure from `IMPLEMENTATION_PLAN.md`.
- Add shared types for policy, intent, receipt and rejection codes.
- Add the Manifest V3 extension contexts and typed message boundary.
- Add vault interfaces, lock state and encrypted-storage tests before connecting agents.
- Add environment validation that fails clearly when configuration is missing.
- Add CI or a reproducible local verification command.

### Exit evidence

- Fresh clone installs successfully.
- Unit test runner passes with at least one real test.
- No secrets are committed.
- README contains setup instructions.

## Phase 2 — Independent wallet connection

### Objective

Prove that QoreBound itself can create or import a disposable account, read the real QoreChain testnet and sign a transaction through its own wallet flow.

### Required work

- Integrate the official QoreChain SDK and native signing path.
- Create or import a testnet account into the local encrypted vault.
- Read chain ID and account state.
- Obtain testnet assets through the documented faucet path.
- Submit and confirm one ordinary testnet transaction.
- Record the transaction hash and explorer link.

### Exit evidence

- A real confirmed testnet transaction exists.
- The wallet derives its network state from the chain.
- The integration test can detect a wrong network.

## Phase 3 — Policy kernel

### Objective

Build and test the on-chain authority boundary before adding AI features.

### Required work

Implement the smallest policy/account component that enforces:

- owner,
- agent identity,
- allowed recipient,
- allowed asset,
- maximum amount,
- expiry,
- nonce or execution counter,
- allowed target,
- receipt event.

### Exit evidence

- Valid policy creation works on testnet or the official supported environment.
- Valid action succeeds.
- Wrong recipient, over-limit amount, wrong asset and expired action fail.
- Contract tests cover every required check.

## Phase 4 — Post-quantum cryptography adapter

### Objective

Connect QoreBound to QoreChain’s real post-quantum primitives without inventing cryptography.

### Required work

- Implement the typed crypto adapter.
- Use official ML-KEM-1024 for encrypted recipient-bound payloads where required.
- Use official ML-DSA authorization or key-binding flow where required.
- Bind chain ID, policy ID, nonce, recipient and expiry to the signed message.
- Fail closed when post-quantum authorization is unavailable.

### Exit evidence

- Official SDK calls are visible in source code.
- A positive cryptographic test passes.
- Altered message, altered policy and classical-only authorization fail.
- Parameters and assumptions are documented.

## Phase 5 — Confidential request flow

### Objective

Make the private purchase request usable without leaking plaintext to the backend.

### Required work

- Encrypt a request client-side.
- Store or transmit ciphertext and commitment only.
- Bind recipient, policy, nonce and expiry.
- Decrypt only inside the approved user/agent boundary.
- Add a browser or integration test that confirms plaintext is not sent to the backend.

### Exit evidence

- A real encrypted request is created.
- Ciphertext commitment is reproducible.
- Tampering invalidates the envelope.
- Logs contain no plaintext document.

## Phase 6 — Bounded agent runtime

### Objective

Add useful agent behavior without giving the agent unrestricted authority.

### Required work

- Build the allowlisted tool runtime.
- Parse a deterministic supplier/payment request.
- Produce a structured intent instead of a direct transfer.
- Add prompt-injection handling.
- Make the policy kernel the only execution authority.
- Support deterministic mock mode and real testnet mode.

### Exit evidence

- Agent produces a valid proposal.
- Agent cannot call an arbitrary target.
- Agent cannot override recipient, amount, asset or expiry limits.
- A model explanation never changes the authorization result.

## Phase 7 — Receipts and independent verifier

### Objective

Make every result independently auditable.

### Required work

- Define canonical receipt serialization.
- Anchor receipt commitments on-chain.
- Include policy hash, request commitment, intent hash, transaction ID, outcome and reason code.
- Build a verifier that does not call or trust the agent runtime.
- Add `VALID`, `INVALID` and `INCOMPLETE_EVIDENCE` states.

### Exit evidence

- Successful receipt verifies independently.
- Tampered receipt fails.
- Rejected action has an auditable reason.
- Verifier works from a clean process.

## Phase 8 — Attack laboratory

### Objective

Demonstrate that QoreBound remains safe under realistic compromise.

### Required work

Run and record:

- leaked classical key,
- wrong recipient,
- over-limit amount,
- wrong asset,
- replay,
- expired intent,
- altered policy hash,
- altered request commitment,
- prompt injection.

Use only disposable testnet accounts and funds.

### Exit evidence

- Attack report exists.
- Every attack produces a deterministic expected outcome.
- Classical-key compromise cannot authorize the protected payment.
- A valid protected payment still works after the attack scenario.

## Phase 9 — Evidence and reproducibility

### Objective

Turn implementation claims into judge-verifiable evidence.

### Required work

- Add unit, contract, integration and attack test suites.
- Add one-command verification.
- Add `EVIDENCE.md` mapping claims to tests, source files and transaction links.
- Add `DEPLOYMENTS.md` with chain ID, addresses, versions and timestamps.
- Add threat model and security limitations.

### Exit evidence

- Fresh evaluator can reproduce the core checks.
- Every security claim has evidence.
- Unsupported claims are removed from README and demo.

## Phase 10 — Judge experience

### Objective

Make the technical achievement immediately understandable.

### Required work

- Build the dashboard around the attack narrative.
- Show encrypted input, policy limits, agent proposal, chain execution and verifier result.
- Show rejected attacks with reason codes.
- Add explorer links and a compact architecture view.
- Keep the interface fast and calm; avoid generic chatbot decoration.

### Exit evidence

- A new evaluator can complete the happy path quickly.
- A new evaluator can run the attack demo without developer help.
- All UI status comes from real state or is explicitly labeled simulated.

## Phase 11 — Submission and demo hardening

### Objective

Prepare the public repository and three-minute judge presentation.

### Required work

- Complete README, architecture, security, threat model and AI usage documentation.
- Record the demo using real transactions and a reliable backup recording.
- Run the full delivery checklist.
- Freeze the submission commit.
- Check the license, repository visibility, cover image, demo link and testnet addresses.

### Exit evidence

- Three-minute demo is coherent and evidence-backed.
- Repository is reproducible from a clean clone.
- No secret or unsupported claim remains.
- Final submission maps to every QoreChain requirement.

## Phase N — Post-submission review

### Objective

Preserve credibility after submission and prepare for judge questions.

### Required work

- Prepare short answers about cryptographic assumptions, threat model and limitations.
- Keep a list of known issues and planned improvements.
- Do not change the submitted security claims without recording the reason.
- If finalists receive a change request, make the smallest reviewable change and preserve evidence.

### Final definition of done

QoreBound is complete only when Phases 0 through N have status `COMPLETE`, each phase has exit evidence, the full test suite passes or documented failures are honestly disclosed, and a fresh evaluator can verify one valid action and multiple rejected attacks without trusting the AI agent.

## Phase status format

At the end of every phase, update a status record using this format:

```text
Phase: Phase N — <name>
Status: COMPLETE | BLOCKED | INCOMPLETE
Evidence:
Open blockers:
Next phase:
```
