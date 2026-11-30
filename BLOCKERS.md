# BLOCKERS

Recorded per Phase 0 ("Record technical blockers in `BLOCKERS.md`"). A blocker is only
closed when the evidence exists in the repo or on testnet.

## Open

### B-2 - Current runner cannot rerun all connection checks

The offline network tests now use HTTP response fixtures without opening sockets.
`pnpm test:live` still stopped in setup when Node could not resolve
`api-testnet.qore.host` (`ENOTFOUND`). The operator's PowerShell reached Diana
and confirmed the Phase 2 transaction, Phase 3 payment and Phase 6 agent payment.
Both official Diana REST hosts still return `ENOTFOUND` from this runner.
The operator also ran the live Phase 7 verifier successfully from PowerShell.
See the [recorded verification](deployments/PHASE6.md#phase-7-independent-verification).
The Phase 9 `pnpm verify --live` run repeated the DNS failure after the core
checks passed. The operator's Phase 8 payment and live read-only checks are
recorded in [the drill results](tests/attacks/PHASE8.md#diana-proof).

### B-4 - Phase 9 clean-checkout verification pending

The core checks pass in the existing checkout. A clean clone attempt stopped
when Git for Windows could not start its shell in this runner (`0xC0000022`).
Confirm the frozen install and core checks from a clean clone after committing
the Phase 8 and Phase 9 changes, or use the configured CI job on that revision.

## Tracking items

1. **Other faucet ERC-20 addresses remain unverified.** The Phase 3 workflow uses
   Diana fUSD at `0x97143B771D34ddb9130b807b135Ae675A5a963CA` when its ERC-20
   balance can fund the payment. The faucet bank balance alone did not clear
   that check. The fallback uses the project's valueless BOUNDTEST ERC-20.
   [Build Before Q-Day FAQ](https://build.qorechain.io/faq)
2. **Faucet requires sign-in** (dashboard.qorechain.io/faucet, 100 QOR / 24 h / IP).
   Impact: submitting a new payment proof needs a funded test wallet. The core
   checks and public receipt verification need no funding.

## Closed

### B-1 - Phase 2 confirmed hybrid transaction

The funded operator run confirmed the transaction at block `10981624` with a
verified PQ signature. See [the confirmed receipt](deployments/PHASE2_TX.md).

### B-3 - Official QoreSeal is available

The operator installed `@qorechain/qoreseal@0.1.0`. TypeScript can import the
package, and the real QoreSeal envelope and request-flow tests passed.
