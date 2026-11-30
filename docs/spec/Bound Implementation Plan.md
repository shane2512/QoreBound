# QoreBound Implementation Plan

`PHASES.md` is the authoritative execution roadmap. This file defines the repository structure and migration order for the independent-wallet direction. The coding agent must first inspect the current implementation and create `MIGRATION_STATUS.md` from the template.

## Product migration order

1. Inventory the current dashboard, frontend, agent, crypto and policy code.
2. Keep reusable types and tests where they remain correct.
3. Move the consumer UI into the extension popup and options page.
4. Create the local encrypted vault before agent automation.
5. Add QoreChain account, balance, send and receive functionality.
6. Add transaction decoding and the firewall before dApp connection.
7. Add explicit dApp origin approval and the in-page provider.
8. Add bounded agent capabilities and policy enforcement.
9. Add receipts, verifier and attack laboratory.
10. Finish consumer polish, demo evidence and submission documentation.

## Suggested repository layout

```text
qorebound/
├── apps/extension/
│   ├── popup/
│   ├── options/
│   ├── background/
│   ├── content/
│   └── inpage/
├── apps/demo-dapp/
├── apps/verifier/
├── packages/vault/
├── packages/qorechain-adapter/
├── packages/policy-engine/
├── packages/transaction-decoder/
├── packages/receipt-verifier/
├── packages/shared-types/
├── contracts/
├── tests/unit/
├── tests/integration/
├── tests/attacks/
├── docs/spec/
├── deployments/
├── scripts/
├── README.md
├── SECURITY.md
├── THREAT_MODEL.md
├── MIGRATION_STATUS.md
├── EVIDENCE.md
├── DEPLOYMENTS.md
└── LICENSE
```

## Milestone gates

### Gate A — vault before agents

The local encrypted vault, lock behavior and key lifecycle tests must pass before any autonomous agent can request signing.

### Gate B — firewall before dApps

Transaction decoding and policy evaluation must pass before enabling arbitrary dApp connection.

### Gate C — independent signing before demo

QoreBound must create or import a disposable account and sign a real QoreChain testnet transaction using the official post-quantum path.

### Gate D — attack evidence before polish

Wrong recipient, over-limit amount, replay, expiry and classical-only authorization must fail before final UI polish.

### Gate N — final submission

Every QoreChain requirement must map to code, test or transaction evidence, and the submission must clearly label testnet and experimental limitations.

## Definition of complete

A fresh evaluator can install the extension, create or import a disposable testnet wallet, unlock it, view a balance, send QOR, connect the demo dApp, create an agent capability, review a decoded request, observe a blocked attack and verify a receipt without undocumented tribal knowledge.
