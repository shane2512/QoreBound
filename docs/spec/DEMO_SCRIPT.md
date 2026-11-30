# Bound Three-Minute Demo

Start the [judge dashboard](../../apps/dashboard/README.md) before recording.
Use the same recorded Diana run throughout and keep a separate local copy
of the completed recording. [Phase 8 evidence](../../tests/attacks/PHASE8.md#diana-proof)

## 0:00 to 0:35 — Policy and request

Show the approved recipient, the one-BOUNDTEST payment cap, the encrypted
request commitment and the recipient key registration. The request client
seals the invoice with QoreSeal and the recipient opens it locally. Keep
invoice plaintext and wallet credentials off the screen.

## 0:35 to 1:25 — Agent proposal and checks

Show the intent hash and policy ID. The runtime builds the intent from
structured fields and ignores the invoice memo. Show the kernel's read-only
responses for classical-only authorization, wrong recipient, amount above
the cap and expiry. In the dashboard, open the **Simulated replay** cards.
They replay reason codes from the original Diana read-only calls.

## 1:25 to 2:05 — Payment and replay

Show the confirmed payment of one BOUNDTEST and receipt 3 at
[block 11014708](https://explore.qore.network/block/11014708). Show the
read-only replay check returning NONCE_ALREADY_USED after the payment.

## 2:05 to 2:40 — Independent verification

Select **Verify live** and show the actual result. The verifier checks the
transaction, block, kernel events and receipt registry. The operator's
clean-checkout run returned VALID for receipt 3. [Verification evidence](../../EVIDENCE.md#clean-checkout-verification)

```sh
pnpm exec tsx scripts/phase7-verify.ts 0x2ebe4568dd86c72e15ab4b4fc1846cb0f88656afe9fd32d316b7ff5541a452ee
```

## 2:40 to 3:00 — Reproduce the evidence

Show the repository, the evidence map and the pnpm verify command.
If the Diana RPC fails during the demo, show that status and use the
recorded operator output and explorer block links.
