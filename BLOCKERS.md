# BLOCKERS

Recorded per Phase 0 ("Record technical blockers in `BLOCKERS.md`"). A blocker is only
closed when the evidence exists in the repo or on testnet.

## Open

### B-6 - Public submission evidence pending

Supply a public GitHub URL and a viewable demo video of at most three
minutes. Freeze the submission revision and reproduce the checks from that
revision. The local checkout has no configured Git remote. The browser
walkthrough was confirmed by the operator, but no recording was supplied.

### B-7 - Category interpretation for smart-account spending rules

The official AI Agents criteria list smart-account spending rules. Bound
proves spending enforcement in its EVM kernel. It has no verified native
abstract-account spending-rule run. Obtain organizer confirmation that the
EVM kernel qualifies, or add and verify the native integration before
claiming coverage of that criterion. [Submission evidence](docs/SUBMISSION.md)

### B-8 - Consumer frontend live workflow pending

The live browser workflow requires a funded QoreX wallet on Diana, spendable
ERC-20 fUSD, and a bill file prepared by the approved agent's local QoreSeal
client. Run the wallet approval sequence through mined execution and verify
the resulting payment receipt to close this blocker. The CLI-generated
historical receipts only prove the earlier flow.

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

### B-5 - Phase 10 evaluator walkthrough confirmed

The operator confirmed the dashboard's live receipt check and the replay
case in a regular browser.

## Independent QoreBound wallet migration

- **QB-1, live wallet acceptance, closed.** The operator confirmed a transfer
  signed in QoreBound. Diana reported verified hybrid authorization.
  [Transaction evidence](deployments/QOREBOUND_WALLET.md)
- **QB-2, native on-chain capability enforcement.** The existing ERC-20
  kernel cannot constrain native QOR sends. The official native spending
  rule and installed SDK type expose denomination restrictions and per-send
  and daily limits. A native recipient restriction and a lifetime cap have
  not been established. Native unattended and high-value agent payments
  stay disabled until the required on-chain scope is proven.
  A read-only Diana check returned `config.enabled=true`. The official
  guide and the installed SDK's `SpendingRule` still expose per-execution
  and UTC-day caps, with no native recipient or lifetime budget field.
  [Official authenticator guide](https://docs.qorechain.io/sdk/guides/authenticators/)
- **QB-3, wallet foundation clean-checkout gate, closed.** The operator
  confirmed fresh-checkout verification after committing the extension and
  vault at revision 9456337.
- **QB-4, current extension clean-install gate, closed.** The operator ran scripts/verify-fresh.ps1 on December 1. The frozen install added 227 packages in a fresh directory. All 105 TypeScript tests, 26 contract tests and four live Diana checks passed. Receipts 3 and 4 returned VALID for the pre-redesign snapshot.
