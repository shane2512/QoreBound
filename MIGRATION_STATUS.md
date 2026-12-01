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
Status: COMPLETE
Evidence: Manifest V3 build passed. The manifest grants only storage and
all entrypoints exist in the artifact. Real Web Crypto tests cover storage,
wrong credentials, tampering, lock, expiry, restart and concurrent setup.
The typed popup boundary tests reject unexpected senders and messages.
Typechecking, lint, 74 TypeScript tests and 26 Foundry tests passed.
The operator loaded the unpacked extension and confirmed that the popup
reported an empty vault on first launch.
- The operator confirmed the post-commit clean-checkout verification.
  Revision 9456337 contains both the extension and the vault.
Open blockers: None for Phase 1.
Next phase: Phase 2 - Independent wallet connection.
```

```text
Phase: Phase 2 - Independent wallet connection
Status: COMPLETE
Evidence: The popup supports create/import, one-time recovery display,
unlock/lock, receive address, balance, PQ key matching, and explicit reviews
for registration and native QOR sends. The packaged worker initialized
without Node globals in a worker fixture. All 78 TypeScript tests and 26
Foundry tests passed. The adapter's tests cover wrong network, recovery
import, official SDK hybrid signing with fixture chain reads, and missing
hybrid receipt evidence. No test sent a live transaction.
The adapter reached Diana and independently re-read the historical Phase 2
hybrid receipt at block 10981624. That receipt was created by the earlier CLI.
- The operator confirmed a new browser transfer from the funded extension
  wallet. Diana reported code 0 and verified hybrid authorization for
  71163ACD691EFE88115ABE8A81EA9865480401AF82E43E581F9589F90D91FF5F
  at block 11020215. See deployments/QOREBOUND_WALLET.md.
Open blockers: None for Phase 2.
Next phase: Phase 3 - Policy kernel.
```

```text
Phase: Phase 3 - Policy kernel
Status: COMPLETE
Evidence: Reused the deployed BoundPolicyKernel and ReceiptRegistry for
allowance-backed ERC-20 payments. All 26 Foundry tests passed, covering owner,
agent, recipient, asset, target, amount, expiry, nonce, budget and receipt.
The prior Diana policy creation and read-only rejection results are recorded
in deployments/PHASE3.md. The independent verifier rechecked the original
Diana payment and returned VALID / EXECUTED for receipt 1, block 10982251.
Open blockers: None for the ERC-20 kernel gate. QB-2 remains open for native
on-chain agent spending rules. The extension's manual QOR send is outside the
ERC-20 kernel's scope.
Next phase: Phase 4 - Post-quantum cryptography adapter.
```

```text
Phase: Phase 4 - Post-quantum cryptography adapter
Status: COMPLETE
Evidence: Rechecked 20 tests for the official SDK's ML-DSA-87 intent and
native hybrid signing paths and the official QoreSeal ML-KEM-1024 plus
X25519 recipient envelope. Tests reject changed chain, policy, request
commitment, recipient, nonce and expiry, and a valid classical-only
signature. The extension independently proved its native hybrid send in
Phase 2. Parameters and path boundaries are in packages/crypto-adapter/README.md.
Open blockers: None for Phase 4.
Next phase: Phase 5 - Confidential request flow.
```

```text
Phase: Phase 5 - Confidential request flow
Status: COMPLETE
Evidence: Extracted request sealing, opening and ciphertext validation into
packages/crypto-adapter. The existing dashboard retains HTTP transport and
the agent runtime depends directly on the adapter. All 10 focused tests
passed. The confidential-flow test inspects the upload for ciphertext and
commitment only, reproduces the commitment and rejects tampering even if
the modified ciphertext is rehashed. The original encrypted Diana payment
remains recorded in deployments/PHASE6.md.
Open blockers: None for the shared confidential request flow. No extension
dApp request surface has been enabled.
Next phase: Phase 6 - Bounded agent runtime.
```

```text
Phase: Phase 6 - Bounded agent runtime
Status: COMPLETE
Evidence: The native decoder runs before preview and before SDK signing.
It validates one Diana bank send, checksum-valid recipient and wallet sender,
positive QOR base units, and the exact fee. Unsupported methods, extra fields,
assets and messages are rejected. The existing ERC-20 agent now calls the
shared policy engine before constructing its intent. Its eight regression
tests passed, including memo injection and unauthorized target fields.
The operator confirmed the preview fields and invalid-recipient rejection in
the browser. After the first site connection failed in Chrome, the demo bridge
was moved to an isolated content script. The worker uses browser-supplied
extension identity, origin and frame metadata. The popup loads vault status
independently of site status. The operator confirmed the extension-owned
approval window works in Chrome. The page polls for the approval result.
An address request from an already approved site now opens the same window
if the vault is locked. The demo receives the address after unlock.
The demo retries once after Chrome reports an invalidated extension context.
The developer server reads the demo assets on each refresh.
The extension now accepts a single unsigned QOR proposal per capability,
bound to an approved origin, an unlocked account, a recipient, the exact
native send method and asset, an amount ceiling and a 10-minute expiry.
The operator confirmed that Chrome rejects an out-of-scope proposal and
accepts a matching proposal. A matching request now opens an extension
payment window, including when locked. Unlocking reveals the review. A
separate approval consumes the capability and uses the native hybrid
signer. Declining, revoking or disconnecting clears the request.
The automated worker test covers locked submission, the approval window,
explicit unlock and review, sender isolation, and a single signing call
through a mocked Diana adapter. The verification suite covers the build,
typechecking, lint, 105 TypeScript tests and 26 Foundry tests.
The operator supplied the payment-window transaction. Diana confirmed the
0.1 QOR transfer in block 11030810 with result code 0 and verified hybrid
authorization. See deployments/QOREBOUND_WALLET.md.
The extension can preflight a signed BOUNDTEST proposal against the deployed
kernel, review its on-chain budget, and request explicit approval to relay
through a one-transaction hybrid-authorized EVM window. The setup command
creates a disposable test-token policy and signed proposal without submitting
the payment. Kernel receipt checks use the independent verifier.
The extension preflight rejected the historical signed proposal on Diana
with `POLICY_EXPIRED` in a read-only simulation.
The operator relayed the BOUNDTEST proposal in Chrome. Independent Diana
verification returned VALID and EXECUTED for receipt 4 in block 11031971.
The policy reports one execution and 1 BOUNDTEST spent. See
deployments/QOREBOUND_WALLET.md.
Open blockers: None for the user-approved native wallet and ERC-20 kernel
relay scope. QB-2 remains open for unattended or high-value native payments,
which are outside that scope.
Next phase: Phase 7 - Receipts and independent verifier.
```

```text
Phase: Phase 7 - Receipts and independent verifier
Status: COMPLETE
Evidence: An independent process verified the Chrome BOUNDTEST payment
against Diana and its stored registry anchor. Receipt 4 returned VALID.
Changing the nonce in a copy returned INVALID. A read-only replay
simulation at block 11031971 returned NONCE_ALREADY_USED.
All three verifier unit tests passed, including a verified rejection
fixture with the kernel reason and an INCOMPLETE_EVIDENCE case.
Open blockers: None for the ERC-20 kernel verifier. QB-2 remains open
for unattended native payments.
Next phase: Phase 8 - Attack laboratory.
```

```text
Phase: Phase 8 - Attack laboratory
Status: COMPLETE
Evidence: The build, lint, 105 TypeScript tests and 26 Foundry tests passed.
The extension rejected changed recipients, excess amounts, wrong assets,
expired grants and repeat submissions. The contract preserved payment
state after rejecting classical-only authorization, then accepted the
authorized payment. Independent read-only checks on Diana verified the
disposable regression receipt 3 and Chrome relay receipt 4 as EXECUTED.
The attack report is in tests/attacks/PHASE8.md.
Open blockers: None for the verified wallet and ERC-20 relay scope.
QB-2 remains open for unattended native payments.
Next phase: Phase 9 - Evidence and reproducibility.
```

```text
Phase: Phase 9 - Evidence and reproducibility
Status: COMPLETE
Evidence: The claim-to-test map, deployment record, and threat model now
cover the wallet and Chrome relay. The live verification command checks
receipts 3 and 4. Four network integration tests passed, and independent
Diana read-only checks returned VALID for both receipts.
On December 1, the current workspace passed the extension build, lint,
typechecking and 105 TypeScript tests. A source-only contract copy compiled
offline with Solc 0.8.28 and passed all 26 Foundry tests.
The operator reproduced all of these checks in the current workspace
with pnpm verify --live, including four live integration tests and both
receipt verifications. The frozen install reported Already up to date.
The Windows fresh-source helper was verified in preparation mode. The
network-disabled installation stopped at missing pnpm registry metadata.
The operator ran scripts/verify-fresh.ps1 on December 1. The frozen install added 227 packages in a fresh directory. All 105 TypeScript tests, 26 contract tests and four live Diana checks passed. Receipts 3 and 4 returned VALID for the pre-redesign snapshot.
Open blockers: None for Phase 9.
Next phase: Phase 10 - Judge experience.
```
