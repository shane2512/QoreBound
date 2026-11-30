# QoreBound migration status

QoreBound is a Diana-testnet browser extension. Its background worker will
own local key custody and signing. An agent can propose a payment under a
scoped capability. The worker must decode and evaluate the request before
the user can authorize signing.

## Current implementation inventory

| Existing component                                                    | Decision                                                                | Destination                                                                                   | Regression evidence                                                       | Unresolved risk                                                                                     |
| --------------------------------------------------------------------- | ----------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Dashboard server, QoreX consumer pages and wallet payment routes      | Remove from wallet execution. Keep for legacy evidence during migration | Native wallet popup and options. Historical evidence and dApp fixtures move to apps/demo-dapp | Dashboard consumer, payment-file, network and judge tests                 | Legacy QoreX approvals prove no independent custody                                                 |
| Dashboard confidential client, request wire format and ciphertext API | Refactor                                                                | Optional encrypted bill request path in the demo dApp                                         | Confidential-flow and envelope tests                                      | Never reuse the HTTP backend as a vault or signing service                                          |
| Agent proposal parser and tool allowlist                              | Refactor                                                                | Structured requests to packages/policy-engine                                                 | Agent runtime tests and Phase 8 recorded drill                            | Use the wallet's approved capability as authority. Keep free-form text advisory                     |
| Agent execution helper, wallet-file preparation and signing scripts   | Remove from extension authority                                         | Operator tools remain historical. Background worker signs independently through the adapter   | Phase 2 and Phase 6 confirmed receipts, bounded runtime tests             | An agent must never receive the wallet key or a broad signer                                        |
| Chain client and config                                               | Refactor                                                                | packages/qorechain-adapter                                                                    | SDK import inspection, wrong-network tests and prior native Diana receipt | Existing transport imports need a browser bundle and real MV3 runtime test                          |
| Official ML-DSA and QoreSeal adapters                                 | Keep and reuse after boundary review                                    | packages/qorechain-adapter for the hybrid path and encrypted dApp requests                    | Envelope, intent and recipient enrollment tests                           | An encrypted wallet vault has a separate threat model from recipient envelopes                      |
| Policy types, ABI and canonical hashing                               | Keep and adapt typed contracts                                          | packages/shared-types; existing policy-types remains canonical for the deployed kernel        | Canonical, rejection-code and ABI parity tests                            | New wallet capability schema will need versioning and authority binding                             |
| Solidity policy kernel, registry, interfaces and test token           | Keep as existing EVM evidence. Refactor the wallet integration later    | contracts                                                                                     | 26 Foundry regressions and recorded Diana payment and rejection checks    | The deployed kernel moves ERC-20. It cannot enforce a native QOR transfer                           |
| Independent receipt verifier                                          | Keep and split for reuse                                                | packages/receipt-verifier with apps/verifier as entry point                                   | Verifier tests, receipts 2 and 3 on Diana                                 | Its current receipt format covers the EVM kernel. Native hybrid receipts need separate verification |
| Root toolchain, npm scripts, pnpm workspace, CI and license           | Keep                                                                    | Current toolchain and MIT license                                                             | Existing 94-test baseline and historical clean checkout                   | Extension artifact and a clean install of the migration revision need new evidence                  |

Existing uncommitted source and specification files are retained. Historical
Bound phase completions remain evidence about those features. Independent
extension phase completion requires its own tests and chain evidence.

## Approved layout and execution order

The new paths follow the layout explicitly requested for QoreBound.

- apps/extension/popup, options, background, content, inpage
- apps/demo-dapp and apps/verifier
- packages/vault, qorechain-adapter, policy-engine, transaction-decoder,
  receipt-verifier and shared-types
- contracts, tests, deployments and scripts retain their current homes

The latest wallet brief governs the migration order. The wallet roadmap is
[Bound Phased Execution Roadmap.md](<docs/spec/Bound Phased Execution Roadmap.md>).
The original PHASES.md records the earlier invoice architecture. Its Phase 3
contract gate can reuse the existing kernel and review its limits. Wiring the
extension into an on-chain spending boundary follows local capability checks.
The firewall precedes content and in-page provider activation. Every signing
request requires human approval in the first wallet implementation. Thresholds
may require extra review. Unattended signing needs a separately verified policy
and remains outside the first slice.

## Smallest vertical slice

1. Establish a single-version encrypted vault in the MV3 service worker.
   Use Web Crypto PBKDF2-SHA-256 and AES-256-GCM with a fresh salt and IV.
   Persist ciphertext and format metadata only. An in-memory unlock expires
   or disappears on worker restart. A stale unlock must fail closed.
2. Add the official SDK's disposable account creation and import, public
   address and balance, and one decoded native QOR send with explicit user
   approval. Verify native chain ID, fee, account sequence and the actual
   hybrid confirmation. Any bootstrap key registration is a separately
   explained request.
3. Gate dApp origins behind an already-tested decoder and firewall. Add
   one bill agent capability and verify recipient and amount mutations
   stop before a signer invocation.

Phase 1 needs only the storage permission. No website injection, external
messaging, RPC permissions or signing are needed to prove the vault boundary.

## Unresolved risks and gates

| Risk                           | Required evidence                                                                                                                                                                                        |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Browser SDK integration        | Bundle only the required SDK modules and test against an actual Chromium MV3 runtime. Check native RPC transport, exact host access and worker restart behavior                                          |
| Local unlock and recovery      | Verify real encrypted storage, wrong password, tamper rejection, explicit lock, expiry, concurrent changes and worker restart; later test one-time recovery and no secret exposure to untrusted contexts |
| dApp origin spoofing           | Match browser-reported sender, tab and frame; bind requests to granted origins, one-time approval and exact decoded bytes                                                                                |
| Native on-chain spending rules | Verify native delegation caps and recipient or method scope before any automated or high-value payment is exposed. An EVM receipt cannot prove native QOR enforcement                                    |
| Network and funding            | A funded disposable extension account and live Diana RPC access are necessary for Phase 2. The current runner's network allowlist excludes Diana hosts                                                   |
| Historical evidence            | Keep recorded chain results tied to their original implementation and transaction hashes                                                                                                                 |

```text
Phase: Phase 0 - Understand, verify and freeze scope
Status: COMPLETE
Evidence: Wallet specification reviewed, existing components mapped, official
SDK and testnet preset checked, layout and smallest slice recorded.
Open blockers: Browser and live Diana evidence are required at later gates.
Next phase: Phase 1 - Wallet foundation.
```

```text
Phase: Phase 1 - Wallet foundation
Status: BLOCKED
Evidence: Manifest V3 build passed. The manifest grants only storage and
all entrypoints exist in the artifact. Real Web Crypto tests cover storage,
wrong credentials, tampering, lock, expiry, restart and concurrent setup.
The typed popup boundary tests reject unexpected senders and messages.
Typechecking, lint, 74 TypeScript tests and 26 Foundry tests passed.
The operator loaded the unpacked extension and confirmed that the popup
reported an empty vault on first launch.
Open blockers: QB-3, a fresh install and verification of the migration
revision. The operator's fresh clone passed 63 TypeScript tests and 26
Foundry tests on the earlier revision. That revision did not contain the
extension, vault, or updated verification pipeline.
Next phase: Phase 2 - Independent wallet connection.
```
