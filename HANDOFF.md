# HANDOFF — Bound

Written at the boundary between Phase 2 and Phase 3. Read this fully before continuing,
then read `docs/spec/PHASES.md` (mandatory gates) and `docs/spec/MASTER_PROMPT.md`.

## 1. Where things stand

| Phase | Status | Note |
|---|---|---|
| 0 — Scope, SDK verification | COMPLETE | commit `9864af7` |
| 1 — Repository foundation | COMPLETE | commit `3923c32` |
| 2 — QoreChain connection | INCOMPLETE | code + live read-only tests done; **one exit item open** (real confirmed tx) |
| 3 — Policy kernel | NOT STARTED | an uncommitted, **broken** contract draft exists — see §5 |

The authoritative record is `docs/PHASE_STATUS.md`. Open items are in `BLOCKERS.md`.

**Per the phase rules, Phase 3 must not be marked complete while Phase 2 is incomplete.**
Phase 3 *code and tests* can proceed (they need no funds); its testnet deployment evidence
cannot be produced until B-1 is cleared.

## 2. The one open blocker (B-1): faucet funding

The faucet (https://dashboard.qorechain.io/faucet) needs an interactive sign-in, so only the
operator can do it. A fresh disposable testnet owner account already exists:

- `.env` is written and git-ignored; mnemonic was never printed
- cosmos: `qor1925c5s4w4pjvdmfqk2mg9vg434aqfsu4sumur7`
- evm: `0x2aA98a42aea864c6Ed20b2b682b1158d7A04c395`

Once funded: run `pnpm tx:connect`. It registers the ML-DSA-87 key (if needed), sends one
hybrid-signed transfer, waits for confirmation, checks the `pqc_hybrid_verify` event and
prints the explorer link. Record the hash + link in `deployments/PHASE2_TX.md` and flip
Phase 2 to COMPLETE in `docs/PHASE_STATUS.md` and B-1 to Closed in `BLOCKERS.md`.

`scripts/phase2-connect-tx.ts` has **never been executed against a funded account** — treat
its first run as a debugging session, not a formality.

## 3. What is built and verified

- **Workspace**: pnpm 11.25, Node ≥20.16 (developed on 26.12), TypeScript strict
  (`exactOptionalPropertyTypes`, `verbatimModuleSyntax`, `noUncheckedIndexedAccess`),
  ESLint 9, Prettier, vitest. Root `package.json` has `"type": "module"`.
- **Commands**: `pnpm install`, `pnpm verify` (typecheck + lint + test), `pnpm test`
  (29 offline tests), `pnpm test:live` (read-only against real testnet — passing),
  `pnpm account:init`, `pnpm tx:connect`.
- **`packages/policy-types`**: `PolicyFields`, `IntentFields`, `ReceiptFields`,
  `REJECTION_CODES` (the 11 codes from ONCHAIN_SPEC), canonical JSON + domain-separated
  SHAKE-256 hashing (`bound-v1|label|…`): `policyHash`, `intentHash`, `receiptHash`,
  `requestCommitment`, `envelopeAad`.
- **`packages/config`**: `loadEnv()` — fails with `ConfigError` listing every problem;
  rejects anything but `testnet`.
- **`packages/chain-client`**: `connectChain()` (asserts EVM 9800 + Cosmos
  `qorechain-diana`, throws `WrongNetworkError`), `assertRequiredFeatures()`,
  `readPqKeyStatus`, `readEvmWindow`, `loadUnifiedAccount`, `broadcastNative`,
  `sendNativeQor`, `registerPqKey`, `explorerTxUrl`. Wrong-network detection is unit-tested
  offline against a local fake server.
- **Live-verified on testnet (2026-11-29)**: chain ids on both lanes, precompiles
  `0x…0a01` (pqcVerify) and `0x…0a02` (pqcKeyStatus) active and answering, features
  `pqc-sign-bytes-v2`, `evm-pqc-authorisation-window`, `evm-pqc-window-targets`,
  `pqc-kem-registry`, `abstractaccount-spending-policy` all enabled. ≈1.4 s blocks,
  112.5 gwei gas price.

## 4. Verified QoreChain facts you will need

All in `docs/SDK_AVAILABILITY.md`. The essentials:

- Packages (npm, Apache-2.0): `@qorechain/sdk@0.14.0`, `@qorechain/evm@0.14.0`,
  `@qorechain/qoresign@0.2.0`, `@qorechain/qoreseal@0.1.0`, `@qorechain/pqc@0.2.3`,
  `@qorechain/qorex-types@0.1.0`, `@qorechain/qorex-wallet-mock@0.1.0` (does real hybrid
  signing on testnet — use it for E2E tests).
- Endpoints: REST `https://api-testnet.qore.host`, RPC `https://rpc-testnet.qore.host`,
  EVM `https://evm-testnet.qore.host`. Explorer `https://explore.qore.network/tx/<hash>`.
- Unified account: `deriveUnifiedAccount(mnemonic, index)` gives `privateKey` (secp256k1)
  and `pqc` (ML-DSA-87 pair) from one mnemonic → an attacker can be handed only the key.
- Native lane: `EthNativeSigner(account, { signMode: "hybrid" | "classical", rest })`;
  `"classical"` is valid **only** for the one-time `MsgRegisterPQCKeyV2` bootstrap.
- EVM lane: every EVM tx needs a registered ML-DSA-87 key AND a live window opened by
  hybrid-signed `MsgOpenEVMWindow` (`blocks`, `maxTxs`, `maxValue` incl. fees, `allowedTargets`
  ≤16). Opening advances the nonce: open → read nonce → sign. Re-registering the key closes
  the window. Helpers in `@qorechain/evm` and `/window`.
- On-chain PQ verification: precompile `pqcVerify(bytes,bytes,bytes)→bool` at
  `0x…0a01`; `pqcKeyStatus(address)→(bool,uint8,bytes,bool)` at `0x…0a02`.
- Encryption: `@qorechain/qoreseal` `seal`/`open` with `aad`; recipient keys registered via
  `MsgRegisterKEMKey`; recipient cards signed with QoreSign = the ML-DSA key binding.
- Solidity: solc 0.8.28, optimizer 200 runs (official vault template convention).
- Official reference apps (study, do not copy — copied projects are disqualified):
  https://github.com/qorechain/build-before-qday — `workshop-2/01-qday-vault`,
  `workshop-2/02-pq-agent`, `workshop-3/01-qoreseal`.

## 5. Uncommitted work in the tree — read before touching

`git status` shows: `.gitmodules`, `contracts/lib/forge-std` (submodule, v1.17.0),
`contracts/foundry.toml` (valid), `contracts/.gitignore`, `contracts/foundry.lock`,
`contracts/src/`.

- `contracts/src/IQorePQC.sol` — valid, usable.
- `contracts/src/BoundPolicyKernel.sol` — **BROKEN DRAFT. It will not compile**
  (duplicated fields, stray characters, incomplete). It has no `submit`/execute function
  and no ReceiptRegistry. Delete or fully rewrite it. Do not try to patch it line by line.

Also: the contract layout must stay in sync with `packages/policy-types`. The draft's
on-chain hash used `keccak256(abi.encodePacked(...))` while the TS package uses
SHAKE-256 canonical JSON — **these do not agree and nothing decides which wins yet.**
Decide this first (recommendation below).

## 6. Decisions the next agent must make (not yet made)

1. **Hash parity on-chain vs off-chain.** Solidity has no native SHAKE-256 XOF, so the
   kernel cannot recompute the TS `policyHash`/`intentHash` cheaply. Recommended: the
   kernel computes its own commitments with `keccak256(abi.encodePacked(...))` over
   fixed-size fields and treats those as the on-chain truth; the TS side mirrors the same
   packing for what the agent signs and for what the verifier recomputes. Keep the SHAKE-256
   helpers for the request commitment (off-chain only). Document whichever you pick in
   `ARCHITECTURE.md`.
2. **Revert vs. recorded rejection.** ONCHAIN_SPEC wants a receipt event for rejection too.
   Recommended: `submit()` does **not** revert on policy violations — it emits
   `IntentRejected` with the reason code and anchors a receipt in the same transaction, and
   returns `(executed, reasonCode)`. Rejected nonces are not consumed. Invalid input
   (zero-length policy id, malformed calldata) still reverts.
3. **Who holds the funds.** Recommended: kernel pulls from the policy owner via ERC-20
   `transferFrom` at execution (owner approves the kernel once), native QOR paid straight
   from the owner's balance is out of scope for v1 unless needed. Avoids custody.
4. **Making `TARGET_NOT_ALLOWED` real.** Add a `target` field to the intent; it must equal
   the policy's allowed target or the intent is rejected. Otherwise the check is vacuous.
5. **Which asset.** fUSD/fETH/fBTCTest contract addresses are unknown (tracking item in
   BLOCKERS.md). The kernel binds to any asset address; fall back to native QOR or a
   self-deployed test token if the addresses cannot be found.

## 7. Suggested Phase 3 order

1. Settle decisions 1–5; update `packages/policy-types` if the intent shape changes
   (and its tests).
2. Rewrite `contracts/src/BoundPolicyKernel.sol` + add `ReceiptRegistry.sol`. Checks, in
   cheap-first order, each with its exact code from `REJECTION_CODES`: policy exists/active,
   policy hash, policy window, intent window, nonce, asset, recipient, amount, budget and
   execution count, agent matches policy, `pqcKeyStatus(agent)` registered + possession
   proven (else `CLASSICAL_ONLY_AUTHORIZATION`), `pqcVerify` (else `INVALID_SIGNATURE`),
   target, request commitment. Mark the nonce used **before** the external transfer.
3. Foundry tests for every case in ONCHAIN_SPEC "Contract tests" (13 listed) — use a
   mocked precompile address for the unit tests (the kernel reads the address from a
   constant; make it overridable in a test harness via `etch`, not a constructor arg).
4. `forge build` + `forge test` green; commit.
5. Deployment to testnet only after B-1 is funded. Record addresses, compiler version,
   chain id and deploy tx in `DEPLOYMENTS.md`.

## 8. Standing rules (from the master prompt — do not relax)

- Phase order is mandatory; report status, evidence, blockers, next phase at the end of
  every phase in the exact block format from `docs/spec/PHASES.md`.
- If a QoreChain primitive is unavailable, stop and document — never fake PQ behavior.
- Testnet path must use the official packages; mock crypto only in clearly-labeled unit tests.
- Never log or commit mnemonics, private keys, recovery codes or invoice plaintext.
- UI state comes from the chain or is labeled simulated; never invent transaction hashes.
- Only evidence-backed claims in README/demo.

## 9. Known rough edges

- `docs/PHASE_STATUS.md` lists Phase 2 as INCOMPLETE; keep that until B-1 closes.
- `README.md` is a Phase-1-level draft; full README/ARCHITECTURE/SECURITY/THREAT_MODEL/
  AI_USAGE/EVIDENCE/DEPLOYMENTS are still to be written (Phases 9–11).
- Repo has no remote yet; publishing to GitHub is a later, explicit step.
- Local commits use a placeholder identity (`Bound <bound@example.invalid>`).
