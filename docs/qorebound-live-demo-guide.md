# QoreBound live demo guide

Record a 90-second walkthrough of the Chrome extension and web wallet. Use the **web wallet** to block an over-limit agent request, then review, sign, and check the confirmation of a valid Diana testnet payment.

## 1. Start the app and load the extension

Run these commands from `D:\Bound` in PowerShell. Leave the development server running while recording.

```powershell
npm.cmd run extension:build
npm.cmd run dev
```

1. Open `chrome://extensions`. If QoreBound is already installed from this project, click **Reload** on its card. For a new install, enable **Developer mode**, choose **Load unpacked**, and select `D:\Bound\dist\extension`.
2. Pin QoreBound from the browser’s Extensions menu so the toolbar icon is easy to show.
3. Open [the local landing page](http://127.0.0.1:4173/) and click **Open Web Wallet**, or open [the wallet directly](http://127.0.0.1:4173/wallet/). Use the same hostname and port throughout preparation and recording. Each browser origin has its own vault.
4. In the extension popup, unlock a disposable wallet so you can show its Home screen in the opening shot. The extension is a separate wallet interface and is unnecessary for web signing. You can use a different test account in each interface.

## 2. Prepare the sender and recipient off camera

| Role          | What to prepare                                                                                                     |
| ------------- | ------------------------------------------------------------------------------------------------------------------- |
| **Sender**    | The unlocked account in the web wallet. Fund it with Diana test QOR and complete its post-quantum key registration. |
| **Recipient** | The complete `qor1…` address of a different disposable Diana account you control. Use its public address only.      |

### Web sender

1. If the web wallet already has the intended account, click **Unlock** and enter its wallet password. Otherwise, select **Create new wallet**, enter a password of at least 12 characters in **Wallet password**, and click **Create wallet**. Save the recovery phrase privately, click **I saved it**, then unlock. To restore an existing disposable account on first setup, use **Import wallet** and fill **Wallet password** and **Disposable recovery phrase**.
2. On Home, choose **Receive → Copy address**. This is the **sender** address you will fund.
3. Choose **Diana faucet** from Receive. The dashboard may ask you to sign in. Request **Diana testnet QOR** for the sender address you copied. Aim for at least **1 QOR** in the sender wallet before rehearsing. The demo payment is **0.1 QOR**, and the wallet displays a **0.1 QOR** transaction fee. Key registration, if needed, is a separate transaction. [Diana faucet](https://dashboard.qorechain.io/faucet)
4. Return to the web wallet and use **Settings → Refresh wallet**. Check the balance on Home.
5. Open **Protection**. If it already says **ML-DSA-87 key verified on Diana**, go to the recipient steps. If you see **Review key registration**, click it, then click **Continue to signing → Sign and submit**. In **Activity**, select **Check confirmation**. After registration confirms, use **Settings → Refresh wallet**, then check Protection again.
6. Resolve **Diana registration status unavailable** or a key mismatch before recording. A visible **Send** tile alone does not mean the account is ready to sign.

### Public recipient address

Use a second disposable account you already own, or create one off camera in the web wallet:

1. Click **Manage accounts → Add an account**. Fill **Account name** with `Demo recipient` and **Wallet password** with a private password. Leave **Recovery phrase to import, optional** blank for a new wallet, then click **Add account**.
2. Save the recipient’s recovery phrase privately, click **I saved it**, and unlock the recipient account. Choose **Home → Receive → Copy address**. Keep this public address ready to paste.
3. Click **Manage accounts**. Select the original sender, usually **Account 1** unless you renamed it, and unlock it. Confirm the active account has your test QOR and verified key. The recipient address must differ from the sender address.

## 3. Set up the permission just before recording

In the unlocked **web wallet**, open **Agents** in the bottom navigation and expand **Agent proposal**.

| Field                      | Exact entry                                                  |
| -------------------------- | ------------------------------------------------------------ |
| **Allowed recipient**      | Paste the full second account address beginning with `qor1`. |
| **Maximum payment in QOR** | `1`                                                          |

Click **Create proposal capability**. The panel should show the recipient, the **1 QOR** maximum, the expiry time, and the **Requested amount in QOR** field. If an old permission is already present, click **Revoke capability** before creating this one.

Set up the permission within **10 minutes** of filming. If you rehearse through signing, create a new permission for the recorded take. For the opening shot, return to **Home**, then open the extension popup. Keep the funded web wallet ready in the browser tab.

## 4. Record the 90-second take

| Time          | Exact navigation and action                                                                                                                                   | Say                                                                                                                                                                                                     |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **0:00–0:12** | Open the **QoreBound** toolbar popup and show its Home screen. Close it and switch to the **web wallet** tab.                                                 | “This is QoreBound, an independent wallet for QoreChain’s Diana testnet. It runs as a browser extension and as a web wallet. I’ll run the payment demo in the browser, where the wallet signs locally.” |
| **0:12–0:24** | In the web wallet, choose **Agents → Agent proposal**. Point to the approved address and **1 QOR** limit.                                                     | “I’ve given the demo agent permission to request one payment to this approved address, up to one QOR. The wallet still needs my approval before it signs.”                                              |
| **0:24–0:40** | In **Requested amount in QOR**, enter `1.000001` and click **Test proposal**. Hold on **The proposal amount exceeds the agent capability.**                   | “First, I’ll ask for just one base unit more than the limit. QoreBound rejects the request before it reaches the signing screen. This attempt sent no transaction and moved no funds.”                  |
| **0:40–0:57** | Replace the amount with `0.1`. Click **Test proposal → Open payment review**. Show the recipient, **0.1 QOR** amount, **0.1 QOR** fee, and Diana network.     | “Now I’ll request point one QOR for the approved recipient. It passes the policy check, and the wallet shows me exactly what I’m about to authorize, including the fee and the Diana network.”          |
| **0:57–1:11** | Click **Continue to signing → Sign and submit**. The web wallet opens **Activity**.                                                                           | “I approve the payment here. The web wallet signs it locally and submits it to Diana. The transaction now appears in Activity.”                                                                         |
| **1:11–1:23** | Click **Check confirmation**. If the wallet shows **Transaction confirmed** and **Confirmed · hybrid signature verified**, open **View in explorer** briefly. | “Diana confirmed the payment, and the wallet verified the hybrid signature. The explorer links this result to the testnet transaction.”                                                                 |
| **1:23–1:30** | End on the confirmation or use a split frame with the earlier rejection.                                                                                      | “The agent can ask. QoreBound checks the limits, and the user decides what gets signed.”                                                                                                                |

### Final overlay when the live payment confirms

```text
Over-limit request · BLOCKED BEFORE SIGNING
Approved payment · CONFIRMED ON DIANA
```

## 5. If something goes wrong

| What you see                                      | What to do                                                                                                                                                                                                                                                                                                                                                       |
| ------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **The wallet locked while you were preparing**    | Unlock off camera and reopen **Agents → Agent proposal**. Check the expiry and create a fresh permission if needed.                                                                                                                                                                                                                                              |
| **The proposal form is missing**                  | In **Agents**, expand **Agent proposal**. Create a permission if none exists. If there is already an unsigned proposal or an old permission, use **Revoke capability** and create a fresh one for a clean take.                                                                                                                                                  |
| **The recipient fails validation**                | Paste the complete public `qor1…` address of a different Diana test account. The text `Demo recipient` is an account name. The field expects the address.                                                                                                                                                                                                        |
| **Open payment review fails**                     | Check **Protection** for a verified ML-DSA-87 key. Refresh the sender balance and ensure the account has **0.2 QOR** available for the payment and displayed fee. Also check for an earlier pending transaction in **Activity**.                                                                                                                                 |
| **Confirmation is still pending during the take** | Show the pending screen. Keep the transaction hash and check its status before attempting another payment. For the recording, cut to a real earlier transaction labeled **Recorded testnet evidence**. Say, “This attempt is still pending. Here’s an earlier payment confirmed on Diana.”                                                                       |
| **You need a real backup transaction**            | Use your own confirmed recording, or use the documented [native QOR agent payment](https://explore.qore.network/tx/50296663C11D4E606A6DA3BDB1077C626A2CF3C430309E9EBD9D73370F63739A) and label it **Recorded extension transaction**. Its provenance is in [the wallet evidence notes](../deployments/QOREBOUND_WALLET.md#agent-proposal-approved-in-qorebound). |

The built-in web demo simulates an agent proposal and uses the recipient already named in the permission. Keep the recorded attack to the over-limit amount. The walkthrough does not demonstrate a changed recipient, monthly budget, or risk score. Keep wallet setup and secret material off camera.
