# QoreBound Web Wallet

Run `npm run dev` to build and start the wallet. Open
`http://127.0.0.1:4173/wallet/` or select **Open Web Wallet** from the landing page.

Create a fresh Diana testnet wallet, save the recovery phrase offline, then unlock
it. Use **Receive** to copy its address and get test QOR from the
[Diana faucet](https://dashboard.qorechain.io/faucet). Refresh and use
**Protection** to review and confirm key registration. After it confirms, refresh
again to enable **Send**. Review and sign a payment and check confirmation in
**Activity**. In **Agents**, create a permission and enter a test proposal amount.
The wallet blocks amounts over the limit. An accepted proposal must still be
reviewed and signed.

## Host for public access

Run `npm run dev` on the host with environment
variables `QOREBOUND_WALLET_ONLY=1`, `HOST=0.0.0.0`, and the host-provided
`PORT`. Serve the app on a dedicated HTTPS origin. The root URL redirects to
`/wallet/`. The full landing server can point its wallet button there by setting
`QOREBOUND_WEB_WALLET_URL` to that HTTPS URL.

The worker stores the encrypted vault in IndexedDB and performs signing in the
browser. The Node app serves the wallet and relays the public chain lookups and
already signed transactions to the fixed Diana REST endpoint. Deploy the Node
app with the browser build so the relay routes are available.

### Vercel CLI

Run these commands in the repository root from an authenticated Vercel CLI
session. When prompted, select the team and project that should publish QoreBound.

```powershell
$stage = node scripts/build-vercel.mjs
if ($LASTEXITCODE -eq 0) {
  vercel.cmd deploy --prebuilt --prod --cwd $stage
}
```

The prebuilt output packages the landing page, wallet, and Diana relay. It
excludes local credentials. Visitors can open `/wallet/` directly or follow
**Try agent demo** on the landing page. The dashboard's in-memory request store
is instance-local on Vercel and cannot serve as durable storage.

The extension and each web origin use separate vaults. Clearing site data deletes
that origin's local copy. Keep the recovery phrase offline
and use the hosted wallet only on Diana with disposable test funds. Site
connections and signed BOUNDTEST relays are available in the extension.

**Manage accounts** lets you add a new or recovered account, switch accounts, and
rename the active account. Switching requires unlocking the selected account.
In **Settings → View recovery material**, re-enter that account's password to view
its recovery phrase or classical private key. The classical key alone cannot
restore hybrid signing. Use the recovery phrase to restore the whole account.
