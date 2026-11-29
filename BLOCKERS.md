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
The live Phase 7 verifier requires the same regular PowerShell with Diana
EVM RPC access. See the [verifier runbook](apps/verifier/README.md).

## Tracking items

1. **Other faucet ERC-20 addresses remain unverified.** The Phase 3 workflow uses
   Diana fUSD at `0x97143B771D34ddb9130b807b135Ae675A5a963CA` when its ERC-20
   balance can fund the payment. The faucet bank balance alone did not clear
   that check. The fallback uses the project's valueless BOUNDTEST ERC-20.
   [Build Before Q-Day FAQ](https://build.qorechain.io/faq)
2. **Faucet requires sign-in** (dashboard.qorechain.io/faucet, 100 QOR / 24 h / IP).
   Impact: fresh-clone evaluation needs one manual funding step. Documented in README;
   test wallets ship no funds in the repo (secret-handling policy).

## Closed

### B-1 - Phase 2 confirmed hybrid transaction

The funded operator run confirmed the transaction at block `10981624` with a
verified PQ signature. See [the confirmed receipt](deployments/PHASE2_TX.md).

### B-3 - Official QoreSeal is available

The operator installed `@qorechain/qoreseal@0.1.0`. TypeScript can import the
package, and the real QoreSeal envelope and request-flow tests passed.
