# QoreBound on Diana

From the repository root:

```powershell
pnpm install --frozen-lockfile
npm run extension:build
```

Load or reload `dist/extension` under **Load unpacked** at
`chrome://extensions` or `edge://extensions`. Accept the Diana API host
permission. Use only a disposable testnet wallet.

If QoreBound is already installed from `D:\Bound\dist\extension`, use **Reload**
on its extension card. Keep the existing installation so it retains its local vault.
Version `0.1.11` opens the redesigned Settings screen from **Extension options**.

1. Create a wallet and save its recovery phrase privately. Alternatively,
   select **Import wallet**, enter a disposable recovery phrase, and confirm.
   Unlock with your wallet password.

   Use **Manage accounts** to add or import another account, switch between
   accounts, or rename the active account. Each account uses its own password.
   In **Settings → View recovery material**, confirm your password to view the
   recovery phrase or classical private key. Use the phrase to restore hybrid
   signing.
2. Expand **Receive**, copy the address and obtain test QOR at the
   [Diana faucet](https://dashboard.qorechain.io/faucet). Select **Refresh**.
3. If the account has no ML-DSA key, choose **Review key registration**.
   Approve the documented one-time registration and check confirmation.
   Refresh to verify the registered key matches this wallet.
4. Enter a separate disposable recipient and a small test QOR amount.
   Choose **Review payment** and confirm the exact recipient, amount, fee
   and chain. Phase 2 permits plain native QOR sends from the wallet popup.
5. Choose **Check confirmation**. Share the explorer hash once the popup
   shows **Confirmed · hybrid signature verified**. Keep the phrase and
   password private.

The extension uses one bundled background worker and the official SDK
signer. It requests the storage permission and access to the Diana REST
and EVM RPC hosts. Activity stores transaction hashes and receipt status. Open the
explorer before retrying if the broadcast outcome remains unknown. The
popup provides a locally generated QR code and a copyable receive address. General wallet
provider compatibility remain separate work.

## Local dApp address access

1. Rebuild and reload the unpacked extension. Start the local app with
   `npm run dev` on port 4173. If it is already running, restart it so it
   serves the updated demo. The server now reads the demo files on each refresh.
2. Open or refresh `http://127.0.0.1:4173/demo-dapp` after reloading the
   extension, then select **Request address**.
3. QoreBound opens a site-approval window. Unlock if prompted, review the
   origin and choose **Approve address access** or **Decline**. The dApp
   updates automatically. If the window does not open, use **Connected sites**
   in QoreBound's toolbar popup.
4. Select **Disconnect site** in the toolbar popup. A new request requires approval.

If you request your address again while locked, QoreBound opens the unlock
window and the demo updates after unlock. An active site approval is reused.
If Chrome invalidates the page's extension connection during an extension
reload, the demo refreshes the page once and retries the address request.

Address approval exposes the public address and the chain ID. The isolated
content script is limited to the local demo page. Check for version `0.1.11` on the extension card if you see
an extension ID field or the site controls are blank.

## Local agent proposal

1. Connect the demo and unlock the wallet. In the toolbar popup, expand
   **Agent proposal**. Enter a disposable recipient other than this wallet,
   set a limit such as 1 QOR, and create the capability.
2. Copy its ID into the demo. Try an amount of 1,000,001 base units against
   a 1 QOR cap, or change the recipient. QoreBound declines the proposal.
3. Keep the demo tab open and lock QoreBound from the toolbar. Submit 100,000
   base units with the allowed recipient. The wallet opens a payment window
   and asks you to unlock. If Chrome does not open it, unlock from the toolbar
   and select **Agent proposal** and **Open payment review**.
4. Review the origin, recipient, QOR amount, fee and Diana network. Select
   **Approve and sign** to send from your disposable wallet, or **Decline**
   to discard the request. Select **Check confirmation** after approval
   to read Diana's transaction status.
5. Request a fresh capability before testing again. A repeat submission with
   the same ID is declined.

Payment approval is an explicit wallet action. The wallet consumes the
proposal capability once and applies its native hybrid signing checks.

## Relay an on-chain BOUNDTEST proposal

1. Run `npm run extension:build`, then reload QoreBound in Chrome.
2. With a registered, funded disposable Diana owner in the repo's local
   `.env`, run `forge build --root contracts` and
   `npm run phase6:prepare-kernel`. Setup spends test-network fees to deploy
   BOUNDTEST, create a short-lived kernel policy and set the exact ERC-20
   allowance. It prints a local signed proposal file path and the expiry.
   Keep the file private until it has been used or expired.
3. In an unlocked QoreBound wallet with a verified Diana ML-DSA key and
   enough test QOR for the relay fees, open **On-chain test-token proposal**.
   Paste the file contents and choose **Review on Diana**. Review the
   owner, recipient, amount, policy budget and relay fee caps.
4. Choose **Approve and relay**, then **Check kernel receipt**. The wallet
   opens a hybrid-signed native authorization window scoped to one EVM
   transaction to the kernel. The EVM transaction uses secp256k1 and carries
   the agent's ML-DSA-signed intent. The kernel enforces the policy and
   anchors the outcome, which the wallet verifies from Diana.

The relay wallet pays the fees and can be different from the BOUNDTEST
owner. The policy and allowance must already exist. If relay is interrupted
after a window opens, check the recorded window transaction and wait for the
200-block window to expire before retrying.
