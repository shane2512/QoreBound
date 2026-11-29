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
Status: INCOMPLETE (one exit item pending a user-only step)
Evidence:
- packages/chain-client: connectChain() asserts BOTH lanes (EVM 9800 via
  eth_chainId, Cosmos qorechain-diana via node_info) and throws
  WrongNetworkError with the actual ids on any mismatch — wrong-network
  detection is unit-tested offline against a local fake server.
- assertRequiredFeatures() refuses to run unless pqc-sign-bytes-v2,
  evm-pqc-authorisation-window, pqc-kem-registry and
  abstractaccount-spending-policy are enabled on chain (fail closed).
- Write path implemented per official SDK patterns: registerPqKey()
  (MsgRegisterPQCKeyV2 + proof of possession, the one classical-signed
  bootstrap message; refuses to double-register), sendNativeQor() and
  broadcastNative() (hybrid EthNativeSigner path over StargateClient).
- LIVE read-only integration tests pass against the real testnet
  (pnpm test:live): both lanes verified, recent height, required protocol
  features enabled, PQ key registry route answers honestly for an
  unregistered probe account (tests/integration/chain-connection.test.ts).
- pnpm tx:connect (scripts/phase2-connect-tx.ts): funded path that
  registers the key if needed, sends a real hybrid-signed transfer, waits
  for confirmation, verifies the pqc_hybrid_verify event and prints the
  explorer link. Awaiting faucet funds to produce the transaction evidence.
- Offline suite still green: 29 tests, typecheck, lint, format clean.
Open blockers: faucet requires interactive sign-in (dashboard.qorechain.io/faucet,
100 QOR / 24 h) — only the operator can fund the account; the confirmed
transaction hash cannot be produced without it. Recorded in BLOCKERS.md.
Next phase: Phase 3 — Policy kernel (code proceeds; tx evidence lands when funded).
