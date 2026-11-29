# BLOCKERS

Recorded per Phase 0 ("Record technical blockers in `BLOCKERS.md`"). A blocker is only
closed when the evidence exists in the repo or on testnet.

## Open

None blocking Phase 0. Two tracking items below are scoped as work, not blockers.

## Tracking items

1. **fUSD/fETH/fBTCTest token contract addresses unknown.** The kits page names the
   zero-value test tokens but the retrievable pages did not list 0x addresses. Impact:
   token-binding demo may need to use native QOR (a real testnet asset) or an own
   MockAsset on testnet as the policy's allowed asset. Resolution path: ask on the
   official Discord / check dashboard.qorechain.io after sign-in. Not blocking: the
   policy kernel binds to *any* asset address; native QOR is a real asset path.
2. **Faucet requires sign-in** (dashboard.qorechain.io/faucet, 100 QOR / 24 h / IP).
   Impact: fresh-clone evaluation needs one manual funding step. Documented in README;
   test wallets ship no funds in the repo (secret-handling policy).

## Closed

(none yet)
