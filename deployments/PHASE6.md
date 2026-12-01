# Phase 6 live agent payment on Diana

The operator proof confirmed a payment of one disposable BOUNDTEST after
sealing a test invoice to the registered ML-KEM-1024 recipient and generating
the payment intent in the bounded runtime. The existing Phase 3 kernel and
registry were reused. The proof wallet served as owner, agent and relayer.

| Field              | Evidence                                                             |
| ------------------ | -------------------------------------------------------------------- |
| EVM chain ID       | `9800`                                                               |
| Test asset         | `0x41aa0ab4efbcd0929349cd09b64489fb0761ee63`                         |
| Request commitment | `0x8991659548f3852958fbbc0bdd8d4a7920a62a981650f2774802ba0f6a6a3d7f` |
| Policy ID          | `0x539889f97747e541330f28f65f7697d861ce5da160896b2e2757a4f47506aeec` |
| Intent hash        | `0x6971648f57363743ff7ea0ef2aa42246a62e6e53476bc730abdec913be97e010` |
| EVM transaction    | `0xe2de14922d77bb6453f7a63a16e29041a2f44a8b944793a84601ac7785cc9fd5` |
| Receipt ID         | `0x0000000000000000000000000000000000000000000000000000000000000002` |
| Block              | `10984438`                                                           |

The proof verified the receipt anchor, payment log and recipient balance
increase. The explorer confirmed the successful consensus transaction and
matched its EVM hash to the proof.

- [Recipient key enrollment](https://explore.qore.network/tx/803143DEB3478F74B00DBA0100527D3678F395719FE1DEA232764089EA812FC9)
- [One-transaction agent authorization window](https://explore.qore.network/tx/DE2413F7E22D3E308B40E9CB39DAEB9BAA9B62AB87C509D70BCDABB628465A2D)
- [Confirmed agent payment and matching EVM hash](https://explore.qore.network/tx/F2F59D6B09D107E434C6C521E4399B2FFFF6C599FA03E17EBEB840745A252659)

## Phase 7 independent verification

On November 30, 2026, the operator ran the read-only verifier against the
EVM transaction above. It returned `VALID` with outcome `EXECUTED`, receipt
ID 2, and block `10984438`.

- On-chain commitment `0xa6c4525b2cc5c9ce2c830f2d714a3fdd0dfae6c92b142910101434c6e18cb24b`
- Canonical export hash `0x3a81e0fef00235c00cb59d09a8976f96e0979ece9389f194c08daca241ea03e8`

The operator reproduced the read-only check from PowerShell using
`npm exec --offline -- tsx scripts/phase7-verify.ts` with the EVM hash
above. It returned `VALID` with the same receipt ID, on-chain commitment
and canonical export hash.
