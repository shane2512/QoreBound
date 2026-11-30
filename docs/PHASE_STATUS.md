# Phase status record (updated at the end of every phase)

Format per PHASES.md. Most recent phase last.

```text
Phase: Phase 0 — Understand, verify and freeze scope
Status: COMPLETE
Evidence:
- Full specification pack read (15 files, docs/spec/).
- docs/SDK_AVAILABILITY.md: network facts live-verified (chain id 9800 /
  qorechain-diana, v3.2.9, REST/EVM endpoints answering, precompiles 0x0a01/0x0a02
  active, pqc-sign-bytes-v2 + evm-pqc-authorisation-window + pqc-kem-registry +
  abstractaccount-spending-policy all enabled), official package versions and
  APIs confirmed from registry + type definitions.
- Track requirements confirmed from build.qorechain.io/prizes: "Scoped EVM window;
  transaction, value, duration and target limits; smart-account spending rules;
  authenticated messaging" — each mapped to an official QoreChain primitive in
  docs/SDK_AVAILABILITY.md §7.
- Repository created with MIT LICENSE, .env.example, .gitignore,
  docs/SECRET_HANDLING.md, BLOCKERS.md (no open blockers), canonical spec pack
  in docs/spec/ (PHASES.md present).
Open blockers: none (2 tracking items in BLOCKERS.md, neither blocking).
Next phase: Phase 1 — Repository foundation.
```

```text
Phase: Phase 1 — Repository foundation
Status: COMPLETE
Evidence:
- pnpm workspace (pnpm@11.25.0, Node >=20.16) with packages/config,
  packages/policy-types and placeholder trees per docs/spec/IMPLEMENTATION_PLAN.md
  (apps/, contracts/, tests/, deployments/, scripts/).
- TypeScript strict (tsconfig.base.json: noUncheckedIndexedAccess,
  exactOptionalPropertyTypes, verbatimModuleSyntax), ESLint 9 flat config +
  typescript-eslint, Prettier; `pnpm verify` = typecheck + lint + unit tests;
  CI workflow (.github/workflows/ci.yml) runs the same pipeline.
- Shared types committed: PolicyFields, IntentFields, ReceiptFields,
  REJECTION_CODES (the 11 stable codes from ONCHAIN_SPEC), canonical JSON
  serialization and domain-separated SHAKE-256 hashing (bound-v1|label|...),
  policyHash/intentHash/receiptHash/requestCommitment/envelopeAad.
- Environment validation (@bound/config): fails with a ConfigError listing every
  missing/invalid variable; rejects any network other than testnet; requires a
  QRC1 recovery code with a raw private key; documents official endpoints.
- 23 unit tests pass (pnpm test), typecheck and lint clean, Prettier clean.
  Fresh clone installs (pnpm install + pnpm verify verified locally).
- README contains setup instructions and command table. No secrets committed
  (.gitignore covers .env, .keys/, key files).
Open blockers: none.
Next phase: Phase 2 — QoreChain connection.
```

```text
Phase: Phase 2 — QoreChain connection
Status: COMPLETE
Evidence:
- packages/chain-client: connectChain() asserts BOTH lanes (EVM 9800 via
  eth_chainId, Cosmos qorechain-diana via node_info) and throws
  WrongNetworkError with the actual ids on any mismatch — wrong-network
  detection is unit-tested offline against HTTP response fixtures.
- assertRequiredFeatures() refuses to run unless pqc-sign-bytes-v2,
  evm-pqc-authorisation-window, pqc-kem-registry and
  abstractaccount-spending-policy are enabled on chain (fail closed).
- Write path implemented per official SDK patterns: registerPqKey()
  (MsgRegisterPQCKeyV2 + proof of possession, the one classical-signed
  bootstrap message; refuses to double-register), sendNativeQor() and
  broadcastNative() (hybrid EthNativeSigner path over StargateClient).
- Handoff reports prior passing read-only integration tests against the real testnet
  (pnpm test:live): both lanes verified, recent height, required protocol
  features enabled, PQ key registry route answers honestly for an
  unregistered probe account (tests/integration/chain-connection.test.ts).
- pnpm tx:connect (scripts/phase2-connect-tx.ts): funded path that
  registers the key if needed, sends a real hybrid-signed transfer, waits
  for confirmation, verifies the pqc_hybrid_verify event and prints the
  explorer link only after a matching hash, positive height, code 0 and
  verified PQC event are confirmed. The operator's funded run succeeded with hash
  7A6E40782E68F0626C87FDF1C16D356B9AB40A967B2F5CCB3F06F5C9A80C26F8
  at block 10981624, with code 0 and pqc_hybrid_verify status verified.
  The Diana explorer independently confirmed the successful hybrid transfer.
  Evidence and explorer link are in deployments/PHASE2_TX.md.
- Takeover baseline (2026-11-29): pnpm install, typecheck and lint passed.
  The 29-test run had 23 passes and 6 loopback EACCES failures. The live suite
  stopped at Diana REST DNS resolution before its 4 test cases could run.
- A separate read from the official Diana bank endpoint confirmed 100 QOR for
  the documented disposable owner on 2026-11-29.
- Dashboard network status now checks both chain IDs and fetches the latest
  block with the shared chain client on each load. Unit tests exercise the
  verified and unavailable states. Live browser-to-server verification is pending.
- The six offline wrong-network and transport tests now use HTTP response
  fixtures and require no local sockets. All 31 offline tests pass. Workspace
  typechecking and lint passed when run separately with installed dependencies.
  The combined verification command tried to relink dependencies and was denied
  by the runner. Live setup still stops on Node DNS.
Open blockers: None for Phase 2 exit. B-2 remains an execution restriction of
this runner for future live work.
Next phase: Phase 3 - Policy kernel.
```

```text
Phase: Phase 3 - Policy kernel
Status: COMPLETE
Evidence:
- ARCHITECTURE.md records the five handoff decisions.
- BoundPolicyKernel and ReceiptRegistry compile with Foundry and Solidity
  0.8.28. The kernel enforces the policy before ERC-20 transferFrom and queries
  the official pqcKeyStatus and pqcVerify addresses for authorization.
- 25 local Foundry tests pass, including all 13 ONCHAIN_SPEC cases, failed
  transfer rollback and matching Solidity and TypeScript ABI vectors.
  The contract suite uses unit-test-only precompile stand-ins.
- The 23 TypeScript unit tests that need no sockets pass with the installed
  dependencies. The runner denied pnpm's dependency relink. Git metadata is
  read-only here, so the Phase 3 changes remain in the working tree.
- scripts/phase3-testnet.ts prepares the deployment and live policy proof with
  distinct QoreChain EVM windows. The proof uses the official Diana fUSD address
  listed in the hackathon FAQ and checks token metadata before authorizing a spend.
  PowerShell commands are documented in scripts/README.md.
- The operator deployed the kernel and registry on Diana at block 10981941.
  Addresses and transaction links are recorded in deployments/PHASE3.md.
- The first live proof stopped before signing because the fUSD ERC-20 reported
  less than 1 fUSD. The proof now deploys a fixed-supply BOUNDTEST ERC-20 when
  faucet fUSD is insufficient on the EVM side. The existing kernel is reused.
  A local test passes for the fallback token transfer and allowance consumption.
- The corrected proof was invoked from this runner and stopped at network setup.
  Both official Diana REST hostnames returned ENOTFOUND from Node.
- The operator's corrected run created the policy and transferred one
  BOUNDTEST on Diana at block 10982251. It verified the receipt anchor and
  recipient balance. Live simulations returned all four required rejection
  codes. The explorer independently matched the payment's EVM hash and block.
  Evidence is in deployments/PHASE3.md.
Open blockers: None for Phase 3 exit. B-2 still limits live operations from this runner.
Next phase: Phase 4 - Post-quantum cryptography adapter.
```

```text
Phase: Phase 4 - Post-quantum cryptography adapter
Status: COMPLETE
Evidence:
- packages/crypto-adapter uses the official QoreChain SDK ML-DSA-87 signer
  and verifier with the same intent digest already proven on Diana.
- All 45 TypeScript tests passed, including 14 new adapter tests with real
  keys and signatures. They cover valid ML-DSA-87 authorization, altered
  message, altered policy, recipient, nonce, expiry, chain and kernel, a real
  classical-only signature, and missing post-quantum key material.
- The phase3:prove command now uses the shared signer. Adapter and script
  typechecking and lint passed. Parameters and trust boundaries are
  documented in packages/crypto-adapter/README.md.
- QoreSeal 0.1.0 encrypts in hybrid mode with ML-KEM-1024 and X25519.
  The SDK checks the recipient card against the public keys returned by Diana.
- All 16 adapter tests passed. The QoreSeal tests use real keys and ciphertext
  with registry HTTP fixtures and reject changed AAD, the wrong private key,
  and a card bound to a replaced registry key.
Open blockers: None for Phase 4 exit. Live KEM enrollment was not exercised.
Next phase: Phase 5 - Confidential request flow.
```

```text
Phase: Phase 5 - Confidential request flow
Status: COMPLETE
Evidence:
- The browser-compatible client encrypts with QoreSeal and uploads only the
  salted ciphertext and its commitment. The dashboard API validates and
  stores those two fields in memory and serves them by commitment.
- The recipient opens the ciphertext locally with its keys and original
  binding. The integration test creates a real envelope, records the HTTP
  payload boundary, recomputes the commitment, and verifies that even a
  tampered envelope with a recomputed commitment fails authenticated opening.
- All 48 TypeScript tests passed. The integration uses HTTP response fixtures
  for the Diana key registry, and the request store and encryption are real.
Open blockers: None for Phase 5 exit. A live browser demonstration with registered keys has not run.
Next phase: Phase 6 - Bounded agent runtime.
```

```text
Phase: Phase 6 - Bounded agent runtime
Status: COMPLETE
Evidence:
- The recipient-side runtime turns an encrypted purchase request into a
  deterministic intent, checks supplier and policy constraints, and ignores
  free-form memo instructions. The API transports only the sealed request.
- Mock mode reports SIMULATED without a transaction hash. Testnet mode
  checks Diana chain IDs and the relayer's one-transaction window, signs with
  the official SDK, submits only to the configured kernel, and reads its result
  and the receipt anchor.
- All 56 TypeScript tests passed. Phase 6 tests cover a valid proposal, memo
  injection, a post-proposal modification, amount, recipient, asset, expiry,
  an arbitrary target field, and a missing relayer window. Typechecking and
  lint passed. The SDK uses real cryptography with registry response fixtures.
- The operator's phase6:prove run registered the recipient, created the
  encrypted request and policy, and executed one BOUNDTEST payment through a
  one-transaction window. The explorer confirmed block 10984438 and matched
  the EVM hash. The proof checked the receipt anchor and exact balance
  change. See deployments/PHASE6.md.
Open blockers: None for Phase 6 exit. B-2 still limits live operations from this runner.
Next phase: Phase 7 - Receipts and independent verifier.
```

```text
Phase: Phase 7 - Receipts and independent verifier
Status: COMPLETE
Evidence:
- The read-only verifier uses the configured Diana kernel, public transaction,
  block, receipt events and registry storage. It recomputes the intent and
  anchor hashes, checks payment or rejection events, and exports canonical JSON.
- Local tests cover matching success, an altered receipt, an auditable
  rejection with its reason, and missing evidence.
- The operator ran the verifier from PowerShell against Diana. It returned
  VALID and EXECUTED for receipt 2 at block 10984438. The commitments and
  transaction link are recorded in deployments/PHASE6.md.
Open blockers: None for Phase 7 exit. B-2 still limits live operations from this runner.
Next phase: Phase 8 - Attack laboratory.
```

```text
Phase: Phase 8 - Attack laboratory
Status: COMPLETE
Evidence:
- tests/attacks/PHASE8.md maps all nine scenarios to expected and locally tested outcomes.
- The 26 Foundry tests passed. The new sequence checks that a classical-only
  attempt preserves the allowance, balance, nonce and counters, then succeeds
  with authorized payment and rejects a replay. Foundry uses local PQC stand-ins.
- phase8:prove prepares a disposable Diana policy and runs read-only checks
  around one authorized test payment.
- The operator's live Diana run returned all eight expected kernel
  rejection codes and ignored the invoice memo. It confirmed one authorized
  BOUNDTEST payment with receipt 3 in block 11014708, then rejected the replay.
Open blockers: None for Phase 8 exit. The negative calls were read-only.
Next phase: Phase 9 - Evidence and reproducibility.
```

```text
Phase: Phase 9 - Evidence and reproducibility
Status: COMPLETE
Evidence:
- pnpm verify passed typechecking, lint, 60 TypeScript tests and 26 Foundry
  tests in the current checkout. CI is configured to run the same core checks.
- EVIDENCE.md maps claims to tests and chain records. DEPLOYMENTS.md records
  addresses, versions and links to timestamped blocks. THREAT_MODEL.md sets
  out the trust assumptions and scope. README and the demo script distinguish
  live read-only checks from confirmed transactions.
- The operator reproduced the core checks from a clean clone of 8d4b8c7
  with the pinned Foundry submodule and frozen pnpm lockfile. The optional
  live run passed all four read-only tests and verified receipt 3 as VALID.
Open blockers: None for Phase 9 exit. Sandbox DNS remains a runner limitation.
Next phase: Phase 10 - Judge experience.
```

```text
Phase: Phase 10 - Judge experience
Status: COMPLETE
Evidence:
- The dashboard shows the recorded encrypted request commitment, structured
  proposal, policy limits, payment block and eight labeled attack replays.
- The verifier page calls the existing read-only Diana verifier and shows
  live success only for a verified executed receipt. Recorded evidence remains
  visible if the live check is unavailable.
- Typechecking, lint, 63 TypeScript tests and 26 Foundry tests passed. The
  operator confirmed the live receipt and attack replay from a regular browser.
Open blockers: None for Phase 10 exit.
Next phase: Phase 11 - Submission and demo hardening.
```

```text
Phase: Phase 11 - Submission and demo hardening
Status: BLOCKED
Evidence:
- The local release candidate passed typechecking, lint, 68 TypeScript tests
  and 26 Foundry tests. Clean-checkout verification of the final committed
  revision is pending.
- The submission brief maps official criteria to the scoped Diana window,
  EVM spending kernel, and QoreSeal evidence. It identifies that the native
  abstract-account spending-rule module remains unverified in this app.
- The featured image, demo script, architecture, security, AI usage and
  delivery checklist are prepared. The repository includes its MIT license.
- The wallet frontend imports a sealed request and signed proposal, reads
  Diana policy state, requests owner's QoreX approvals, and independently
  verifies the resulting receipt. The local agent prepares one bill at a
  time. The new browser execution requires a funded acceptance run.
Open blockers: B-6, public repository, frozen commit and video evidence;
B-7, organizer confirmation or native spending-rule evidence; B-8, live
consumer-browser payment acceptance with QoreX.
Next phase: Phase N - Post-submission review, after Phase 11 exits.
```
