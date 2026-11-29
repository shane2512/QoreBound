# Bound Implementation Plan

`PHASES.md` is the authoritative execution roadmap. This file explains the repository shape and implementation discipline used while completing Phase 0 through Phase N. The coding agent must not treat this document as permission to skip a phase.

## Phase mapping

- **Phase 0:** scope, SDK discovery, primitive verification and blockers.
- **Phase 1:** repository foundation and reproducible tooling.
- **Phase 2:** real QoreChain testnet connection.
- **Phase 3:** policy kernel and on-chain authority boundary.
- **Phase 4:** official post-quantum cryptography adapter.
- **Phase 5:** client-side confidential request flow.
- **Phase 6:** bounded agent runtime.
- **Phase 7:** receipts and independent verifier.
- **Phase 8:** attack laboratory.
- **Phase 9:** evidence and reproducibility.
- **Phase 10:** judge experience.
- **Phase 11:** submission and demo hardening.
- **Phase N:** post-submission review and finalist change requests.

Each phase must end with the status format in `PHASES.md`. A phase is complete only when its exit evidence exists in the repository or on QoreChain testnet.

## Suggested repository layout

```text
bound/
├── apps/dashboard/
├── apps/agent-runtime/
├── apps/verifier/
├── contracts/
├── packages/crypto-adapter/
├── packages/policy-types/
├── packages/receipt-format/
├── tests/unit/
├── tests/integration/
├── tests/attacks/
├── docs/spec/
├── deployments/
├── scripts/
├── README.md
├── ARCHITECTURE.md
├── SECURITY.md
├── THREAT_MODEL.md
├── AI_USAGE.md
├── EVIDENCE.md
├── DEPLOYMENTS.md
├── BLOCKERS.md
└── LICENSE
```

## Implementation rules

The first working milestone is not a polished dashboard. It is one real vertical slice: connect QoreX, create a policy, encrypt one request, create a signed intent, verify the policy, execute one testnet payment, anchor one receipt and verify it independently.

Do not add generic chatbot features, unnecessary tokens, a custom bridge, a mixer or a rollup until the required policy and evidence path is working. Every feature must map to a threat, a QoreChain requirement, a judge-visible differentiator or a reproducibility need.

## Milestone gates

### Gate A — before UI polish

Phase 2 must contain a confirmed real testnet transaction.

### Gate B — before security claims

Phases 3 and 4 must reject unauthorized actions and classical-only authorization.

### Gate C — before the demo recording

Phases 7 and 8 must provide an independent verifier and attack evidence.

### Gate D — before submission

Phases 9 through 11 must map every QoreChain requirement to code, test or transaction evidence.

### Gate N — after submission

Phase N must preserve the submitted claims and document every finalist change request.

## Definition of complete

A new engineer can clone the project, follow the README, configure testnet credentials, run tests, execute the happy path, run the attack suite and verify a receipt without undocumented tribal knowledge. The final status must show Phase 0 through Phase N as `COMPLETE`, or any exception must be explicitly documented as a blocker.
