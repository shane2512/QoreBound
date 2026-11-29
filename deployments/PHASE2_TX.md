# Phase 2 confirmation on QoreChain Diana

| Field                 | Confirmed value                                                         |
| --------------------- | ----------------------------------------------------------------------- |
| Cosmos chain ID       | `qorechain-diana`                                                       |
| EVM chain ID          | `9800`                                                                  |
| Disposable owner      | `qor1925c5s4w4pjvdmfqk2mg9vg434aqfsu4sumur7`                            |
| Transaction           | `7A6E40782E68F0626C87FDF1C16D356B9AB40A967B2F5CCB3F06F5C9A80C26F8`      |
| Block                 | `10981624`                                                              |
| Result                | Code `0`, successful `MsgSend` self-transfer of `1000 uqor` (0.001 QOR) |
| Authorization         | secp256k1 + ML-DSA-87, verified on-chain                                |
| PQ verification event | `pqc_hybrid_verify` with `status=verified`                              |

The funded operator run of `pnpm tx:connect` returned the confirmed hash, block,
and PQ verification event. The explorer independently shows success at the same
block, the same sender and recipient, and verified ML-DSA-87 authorization. Select
**Testnet** if the explorer opens on Mainnet.

- [Confirmed hybrid self-transfer](https://explore.qore.network/tx/7A6E40782E68F0626C87FDF1C16D356B9AB40A967B2F5CCB3F06F5C9A80C26F8)
- [One-time PQ key registration from the operator run](https://explore.qore.network/tx/458C8C629904E7274769A33C46AD1FE37BE08CC94A0E6614D7BAC0E93726F31D)
