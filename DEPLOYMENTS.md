# Bound Diana deployments

Network: QoreChain Diana, EVM chain ID `9800`, Cosmos chain ID
`qorechain-diana`. The contracts were built with Solidity `0.8.28` with
optimization enabled and 200 runs. The pinned workspace uses pnpm
`11.25.0`, QoreChain SDK/EVM `0.14.0` and QoreSeal `0.1.0`. Local
verification used Foundry `1.5.1`.

| Contract               | Address                                      | Deployment block                                                                 |
| ---------------------- | -------------------------------------------- | -------------------------------------------------------------------------------- |
| BoundPolicyKernel      | `0x9c6373e8623becb0eed67348bb4edb0086c0c779` | [10981941](https://explore.qore.network/block/10981941)                          |
| ReceiptRegistry        | `0xdf4D8DDDD8B1D41eac7cD58Fa4B8aa2CBAacA647` | [10981941](https://explore.qore.network/block/10981941), created by the kernel   |
| Phase 8 BOUNDTEST      | `0x9d6e3667590dc49933f9662846a9ffe6f1ae59cd` | [11014684](https://explore.qore.network/block/11014684)                          |
| Chrome relay BOUNDTEST | `0xD967e5ed0B97Ee5Ec84440EA27aD38aCE7426F09` | [11031897](https://explore.qore.network/block/11031897), 2026-11-30 19:29:06 IST |

The explorer block records show the deployment timestamps. Deployment
transaction identifiers and earlier proof assets are in the
[Phase 3](deployments/PHASE3.md) and [Phase 6](deployments/PHASE6.md) records.

| Payment proof                         | Date (IST)          | Receipt | Evidence                                                                                                                                                                 |
| ------------------------------------- | ------------------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Phase 6 agent payment                 | 2026-11-30          | 2       | [Confirmed transaction](https://explore.qore.network/tx/F2F59D6B09D107E434C6C521E4399B2FFFF6C599FA03E17EBEB840745A252659)                                                |
| Phase 8 payment after negative checks | 2026-11-30          | 3       | [Block 11014708](https://explore.qore.network/block/11014708) and [operator results](tests/attacks/PHASE8.md#diana-proof)                                                |
| QoreBound 0.1.8 Chrome relay          | 2026-11-30 19:30:55 | 4       | [Block 11031971](https://explore.qore.network/block/11031971) and [independent receipt verification](deployments/QOREBOUND_WALLET.md#boundtest-kernel-relay-from-chrome) |

BOUNDTEST has no monetary value. These deployments are for testnet evaluation.
