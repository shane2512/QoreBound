# QoreBound independent wallet on Diana

The operator confirmed the end-to-end browser flow. A read-only Diana query
for `qor1tjuenuc0cngna0ufhqy0hhp0hq86f72gy8d2x6` returned both successful
transactions from that account.

| Operation           | Diana block | Transaction                                                                                                                                                          |
| ------------------- | ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Register ML-DSA key | 11020146    | [13325BDAAFDF4E0A7DD54D7DD719F479971E144763D8E12E5BD97354689BFF1F](https://explore.qore.network/tx/13325BDAAFDF4E0A7DD54D7DD719F479971E144763D8E12E5BD97354689BFF1F) |
| Send native QOR     | 11020215    | [71163ACD691EFE88115ABE8A81EA9865480401AF82E43E581F9589F90D91FF5F](https://explore.qore.network/tx/71163ACD691EFE88115ABE8A81EA9865480401AF82E43E581F9589F90D91FF5F) |

The transfer was a `cosmos.bank.v1beta1.MsgSend` with result code `0` and
the `pqc_hybrid_verify` event reporting `status=verified`. Attribution to
the browser flow comes from operator confirmation. The chain evidence
confirms the account, transaction and signature result.

## Agent proposal approved in QoreBound

The operator supplied the transaction from the Phase 6 payment-window
walkthrough. A read-only query against the Diana REST API confirmed chain ID
`qorechain-diana`, block `11030810`, and result code `0`. The single
`/cosmos.bank.v1beta1.MsgSend` transferred `100000 uqor` (0.1 QOR) from
`qor1tjuenuc0cngna0ufhqy0hhp0hq86f72gy8d2x6` to
`qor18gkv3hqykjpjf6whc7xzsfyd7l4c2xaxnfvqw8`, with a fee of
`100000 uqor`. Diana emitted `pqc_hybrid_verify` for the sender with
`status=verified` and `algorithm_id=dilithium5`.

[Explorer transaction](https://explore.qore.network/tx/50296663C11D4E606A6DA3BDB1077C626A2CF3C430309E9EBD9D73370F63739A)

The chain confirms the transfer and hybrid signature. The payment-window
attribution comes from the operator walkthrough. The one-use capability is
enforced in the extension for this manually approved native send.

## BOUNDTEST kernel relay from Chrome

The operator reported `EXECUTED` and receipt #4 after using QoreBound's relay
flow. A read-only process located the registry event on Diana and independently
verified the payment log, transaction, and registry commitment. The kernel's
policy state reports one execution and `1000000000000000000` units spent.

| Field | Evidence |
| --- | --- |
| Block | `11031971` |
| Asset | `0xD967e5ed0B97Ee5Ec84440EA27aD38aCE7426F09` |
| Amount | 1 BOUNDTEST |
| Recipient | `0x095936673E9a77828b6B70c5bF0dcCD1832F2Fa5` |
| Policy ID | `0x935dbe4f7f25bef395aa2ff01215d8e0e8a240259adf052bdce6ef7fb74bf705` |
| Receipt ID | `0x0000000000000000000000000000000000000000000000000000000000000004` |
| On-chain commitment | `0x4081be866db6be58b29bf239b11e1873056a3c10818c14474e19e19a01430c21` |
| Canonical export hash | `0xecd24930b70bc67d01dd7228f024f911c118962ec5e6f7f8221269ccec6d1488` |

[Explorer transaction](https://explore.qore.network/tx/0xd55e7730697e37bb274865c7afdcab7474caa243cf7f8194ef328f0624fa4c59)

### Independent receipt checks

A clean process returned `VALID` for receipt #4. Replacing the nonce in
a copy returned `INVALID` with “The supplied receipt differs from chain
evidence.” Replaying the exact call with a read-only Diana simulation at
block `11031971` returned `NONCE_ALREADY_USED`. The verifier unit tests
also passed for an auditable rejection fixture and incomplete evidence.
