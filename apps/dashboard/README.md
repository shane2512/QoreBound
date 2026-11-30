# Bound wallet payments

From the repository root, run:

```powershell
npm run dev
```

Open [Bound](http://127.0.0.1:4173) and connect QoreX on Diana testnet.
The paying wallet needs test QOR for fees and spendable Diana ERC-20 fUSD.
Connecting reads the wallet address and balance. The browser server has no
wallet credentials.

## Prepare and pay a bill

1. Copy the owner address from Bound. On the approved agent's machine,
   configure its Diana mnemonic in the ignored .env file and ensure its
   ML-DSA key is registered. The agent can be a different wallet from the
   paying QoreX owner.
2. Run the command below with the owner, the supplier's actual EVM address,
   the bill amount, and the maximum per-payment amount. Keep the generated
   file out of Git. The command may register the agent's QoreSeal key if
   it is missing. The bill is encrypted and opened locally by the agent.
   Only the sealed envelope and public authorization go into the file.

   ```powershell
   New-Item -ItemType Directory -Force .keys
   npm run payment:prepare -- <owner-address> <supplier-address> 1 3 .keys/bill.json
   ```

3. Import the file in Bound. Review the full recipient address, amount, cap
   and expiry. Confirm **Create protected rule**, **Approve exact amount**,
   and **Pay with QoreX** as individual transactions. Diana checks the
   agent signature and rule. If a hash is pending, select **Check transaction**
   before attempting another action.
4. Bound independently verifies the payment receipt once the transaction is
   mined. A confirmed rejection and a verified execution have different
   receipt outcomes. Use **Receipts** to verify any payment hash for the
   configured kernel and export the result.
5. **Revoke rule** stops future execution of that policy. **Clear payment
   allowance** separately zeros the wallet's fUSD allowance to the kernel.
   The allowance is shared across rules for that wallet and token.

Each file authorizes one bill and expires after one hour. The flow submits
through QoreX on demand. It has no background schedule for recurring payments.

## Recorded evidence

[Judge evidence](http://127.0.0.1:4173/judge) shows the historical Diana drill,
including eight read-only rejection results and receipt 3. Open
[network status](http://127.0.0.1:4173/network) to check the live chain IDs and
latest Cosmos block height.
