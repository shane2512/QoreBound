# Phase 3 deployment on QoreChain Diana

The operator's confirmed deployment output reports these public values.

| Field             | Value                                        |
| ----------------- | -------------------------------------------- |
| EVM chain ID      | `9800`                                       |
| Compiler          | Solidity `0.8.28`                            |
| Deployer          | `0x2aA98a42aea864c6Ed20b2b682b1158d7A04c395` |
| BoundPolicyKernel | `0x9c6373e8623becb0eed67348bb4edb0086c0c779` |
| ReceiptRegistry   | `0xdf4D8DDDD8B1D41eac7cD58Fa4B8aa2CBAacA647` |
| Deployment block  | `10981941`                                   |

- Kernel deployment EVM hash: `0xf00b7323ab30f44e01d7f41c555ab6991760f9dcdc0725087e9149e5868f1860` ([Diana block](https://explore.qore.network/block/10981941))
- [Authorization window transaction](https://explore.qore.network/tx/3F2C4DCAC9E25B19176C0C3CB6301E4F82B70584EFC2CB5DF90527196D39D271)

The first proof attempt stopped before opening a window for the proof. The
on-chain fUSD contract reported zero EVM fUSD for the owner. A second run used
`BOUNDTEST`, the fixed-supply ERC-20 with no monetary value.

| Field                     | Confirmed value                                                      |
| ------------------------- | -------------------------------------------------------------------- |
| BOUNDTEST contract        | `0xfdbc0ed4bd21cc3dfabbbf18f3cebd228c132e85`                         |
| Token deployment EVM hash | `0x01c4c92bdcc21c1a33b0fdbcb7c7ed94ad061050cd1112c46802f2f5d3e59fed` |
| Policy ID                 | `0x85232fca991e95b272eaab266e03ba229a7575a2ab83af62eead40d715a6cdee` |
| Policy creation EVM hash  | `0xa85a2088d62d68614a1a2c3f24462c099967452d019992e48703cbfb72f957b4` |
| Allowance EVM hash        | `0xe73e1f2a4eabe024c2dca2e516bb446ab659ec1563fa2f7e71a7a4507592cae2` |
| Payment EVM hash          | `0x9a49c7c3212e0559ca8b73a4ecd2333dab65d1fa5778b6e50f0aa517f88a4e44` |
| Payment block             | `10982251`                                                           |
| Result                    | One BOUNDTEST transferred and a receipt anchored                     |

The proof verified the `PaymentExecuted` and `ReceiptAnchored` events and the
exact recipient balance change. Before submitting payment, live calls returned
`RECIPIENT_NOT_ALLOWED`, `AMOUNT_LIMIT_EXCEEDED`, `ASSET_NOT_ALLOWED`, and
`INTENT_EXPIRED` for the four modified intents. These rejections were simulated
and have no transaction hashes.

The Diana explorer uses the consensus transaction hash. Its events link the
successful transaction to the EVM payment hash above.
[Verified payment on the Diana explorer](https://explore.qore.network/tx/F87649E8A9841B4271C4F196048195313B8F47B8EF2D69EF06CA453EB6F76575)
