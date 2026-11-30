# Bound Three-Minute Demo

Use the Diana walkthrough from [Phase 8](../../tests/attacks/PHASE8.md#diana-proof).
Show the terminal and explorer for steps outside the dashboard.

## 0:00 to 0:35 — Policy and request

Show the approved recipient, the one-BOUNDTEST payment cap, the encrypted
request commitment and the recipient key registration. The request client
seals the invoice with QoreSeal and the recipient opens it locally. Keep
invoice plaintext and wallet credentials off the screen.

## 0:35 to 1:25 — Agent proposal and checks

Show the intent hash and policy ID. The runtime builds the intent from
structured fields and ignores the invoice memo. Show the kernel's read-only
responses for classical-only authorization, wrong recipient, amount above
the cap and expiry. Label these checks as live simulations on Diana.

## 1:25 to 2:05 — Payment and replay

Show the confirmed payment of one BOUNDTEST and receipt 3 at
[block 11014708](https://explore.qore.network/block/11014708). Show the
read-only replay check returning NONCE_ALREADY_USED after the payment.

## 2:05 to 2:40 — Independent verification

Run the public verifier and show its actual output. It checks the
transaction, block, kernel events and receipt registry. The recorded
[Phase 7 proof](../../deployments/PHASE6.md#phase-7-independent-verification)
returned VALID for receipt 2.

```sh
pnpm exec tsx scripts/phase7-verify.ts 0xe2de14922d77bb6453f7a63a16e29041a2f44a8b944793a84601ac7785cc9fd5
```

## 2:40 to 3:00 — Reproduce the evidence

Show the repository, the evidence map and the pnpm verify command.
If the Diana RPC fails during the demo, show that status and use the
recorded operator output and explorer block links.
