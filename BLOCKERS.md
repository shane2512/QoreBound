# BLOCKERS

Recorded per Phase 0 ("Record technical blockers in `BLOCKERS.md`"). A blocker is only
closed when the evidence exists in the repo or on testnet.

## Open

None for the Phase 9 exit gate.

## Tracking items

1. **Other faucet ERC-20 addresses remain unverified.** The Phase 3 workflow uses
   Diana fUSD at `0x97143B771D34ddb9130b807b135Ae675A5a963CA` when its ERC-20
   balance can fund the payment. The faucet bank balance alone did not clear
   that check. The fallback uses the project's valueless BOUNDTEST ERC-20.
   [Build Before Q-Day FAQ](https://build.qorechain.io/faq)
2. **Faucet requires sign-in** (dashboard.qorechain.io/faucet, 100 QOR / 24 h / IP).
   Impact: submitting a new payment proof needs a funded test wallet. The core
   checks and public receipt verification need no funding.
3. **Diana DNS in the sandbox runner.** The sandbox continues to report
   `ENOTFOUND` for `api-testnet.qore.host`. Use a network-enabled shell for
   `pnpm verify --live`. The operator verified this path from a clean checkout.

## Closed

### B-1 - Phase 2 confirmed hybrid transaction

The funded operator run confirmed the transaction at block `10981624` with a
verified PQ signature. See [the confirmed receipt](deployments/PHASE2_TX.md).

### B-2 - Live Diana verification reproduced

The operator ran `pnpm verify --live` from a clean checkout on November 30,
2026. All four live read-only tests passed and the public verifier returned
`VALID` for Phase 8 receipt 3. The sandbox DNS limitation is tracked above.

### B-3 - Official QoreSeal is available

The operator installed `@qorechain/qoreseal@0.1.0`. TypeScript can import the
package, and the real QoreSeal envelope and request-flow tests passed.

### B-4 - Phase 9 clean-checkout verification reproduced

The operator cloned the committed repo with its pinned Foundry submodule,
ran `pnpm install --frozen-lockfile`, and passed typechecking, lint, all 60
TypeScript tests and all 26 Foundry tests with `pnpm verify`.
