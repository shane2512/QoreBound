# BLOCKERS

Recorded per Phase 0 ("Record technical blockers in `BLOCKERS.md`"). A blocker is only
closed when the evidence exists in the repo or on testnet.

## Open

### B-1 — Phase 2 confirmed transaction awaits faucet funding (operator step)

The faucet (https://dashboard.qorechain.io/faucet) requires an interactive sign-in and
cannot be claimed headlessly. A fresh disposable testnet owner account was generated with
`pnpm account:init` (mnemonic in the git-ignored `.env`, never printed):

- cosmos: `qor1925c5s4w4pjvdmfqk2mg9vg434aqfsu4sumur7`
- evm: `0x2aA98a42aea864c6Ed20b2b682b1158d7A04c395`

Everything else for Phase 2 is implemented and live-tested read-only. The exit evidence
(one confirmed hybrid-signed transaction + explorer link) is produced by `pnpm tx:connect`
as soon as the address holds testnet QOR. Phase 3+ contract work proceeds in parallel
because it needs no funds.

None of the following block the security model; they are scoped as work.

## Tracking items

1. **fUSD/fETH/fBTCTest token contract addresses unknown.** The kits page names the
   zero-value test tokens but the retrievable pages did not list 0x addresses. Impact:
   token-binding demo may need to use native QOR (a real testnet asset) or an own
   MockAsset on testnet as the policy's allowed asset. Resolution path: ask on the
   official Discord / check dashboard.qorechain.io after sign-in. Not blocking: the
   policy kernel binds to _any_ asset address; native QOR is a real asset path.
2. **Faucet requires sign-in** (dashboard.qorechain.io/faucet, 100 QOR / 24 h / IP).
   Impact: fresh-clone evaluation needs one manual funding step. Documented in README;
   test wallets ship no funds in the repo (secret-handling policy).

## Closed

(none yet)
