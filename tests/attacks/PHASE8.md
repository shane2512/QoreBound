# Phase 8 negative authorization checks

The Diana proof uses a separate disposable wallet and a newly deployed
`BOUNDTEST` ERC-20 with no monetary value. It reads the kernel address from
the verified Phase 3 deployment transaction and checks its bytecode.

| Case                                             | Expected result                      | Local regression                                                   |
| ------------------------------------------------ | ------------------------------------ | ------------------------------------------------------------------ |
| Classical signature with no ML-DSA authorization | `CLASSICAL_ONLY_AUTHORIZATION`       | `testClassicalOnlyDoesNotConsumeAllowanceOrBlockAuthorizedPayment` |
| Wrong recipient                                  | `RECIPIENT_NOT_ALLOWED`              | `testWrongRecipient`                                               |
| Amount above policy limit                        | `AMOUNT_LIMIT_EXCEEDED`              | `testAmountTooHigh`                                                |
| Wrong asset                                      | `ASSET_NOT_ALLOWED`                  | `testWrongAsset`                                                   |
| Replay after payment                             | `NONCE_ALREADY_USED`                 | `testReplayedNonce`                                                |
| Expired intent                                   | `INTENT_EXPIRED`                     | `testExpiredIntent`                                                |
| Altered policy hash                              | `INVALID_SIGNATURE`                  | `testAlteredPolicyHash`                                            |
| Altered request commitment                       | `REQUEST_COMMITMENT_MISMATCH`        | `testAlteredRequestCommitmentWithValidSignature`                   |
| Untrusted invoice memo                           | Policy-approved recipient and amount | `agent-runtime.test.ts`                                            |

The Foundry suite uses local PQC precompile stand-ins. The payment sequence
checks that a classical-only rejection preserves balances, allowance, spending
counters and nonce before an authorized payment succeeds. The SDK tests
verify the classical-signature and ML-DSA boundary with real cryptography.

The Diana command runs the negative cases as read-only calls. It submits one
authorized payment after the preflight checks and checks replay after payment.
The read-only checks produce reason codes without transaction hashes.

## Diana proof

The operator's November 30, 2026 run reported all eight expected kernel
rejections in read-only calls and confirmed that the agent ignored the invoice
memo instructions. One authorized BOUNDTEST payment then succeeded, and the
post-payment replay returned `NONCE_ALREADY_USED`.

| Field              | Value                                                                |
| ------------------ | -------------------------------------------------------------------- |
| Chain ID           | `9800`                                                               |
| Disposable account | `0xeeD69edEEe7Ae43962b1A89BE133F057ea0e51db`                         |
| BOUNDTEST          | `0x9d6e3667590dc49933f9662846a9ffe6f1ae59cd`                         |
| Policy ID          | `0xa0dda8584244bac80b70c25aa2a0e12832c6a54f26b6330dc2c7d254338c7a0b` |
| Intent hash        | `0x38858aa0a8b75d86a9a9c418ffeee2fa684f672277dfcf40a34b6185d4ca4b03` |
| Payment EVM hash   | `0x2ebe4568dd86c72e15ab4b4fc1846cb0f88656afe9fd32d316b7ff5541a452ee` |
| Receipt ID         | `0x0000000000000000000000000000000000000000000000000000000000000003` |
| Payment block      | `11014708`                                                           |

[Payment block](https://explore.qore.network/block/11014708) ·
[Scoped payment window](https://explore.qore.network/tx/F90D0EB9F68F21C2BB11581016F9C71E3E061D83CCB8DBBC55FA0AA1E7875316) ·
[Runbook](../../scripts/README.md#phase-8-negative-authorization-proof)

## QoreBound extension regression

The November 30, 2026 migration check passed extension build and typechecking,
lint, 105 TypeScript tests, and all 26 Foundry tests.

- The [extension capability tests](../unit/extension-agent.test.ts) rejected
  a changed recipient, over-limit amount, wrong asset, expired grant and
  repeated submission. The concurrent submission test accepted exactly one.
- The [extension worker tests](../unit/extension-sites.test.ts) verified
  that the dApp cannot invoke signing or relay directly. The trusted wallet
  requires explicit approval and consumes it once.
- The [contract suite](../../contracts/test/BoundPolicyKernel.t.sol) passed
  all eight negative authorization cases in the table above. Its
  classical-only sequence checked that allowance, balance, counters and
  nonce were preserved, then executed the authorized payment.
- The [agent-runtime tests](../../packages/crypto-adapter/test/agent-runtime.test.ts)
  passed the invoice memo and unauthorized target regressions.

Read-only Diana queries independently returned `VALID` and `EXECUTED` for
the earlier disposable-wallet regression (receipt #3, block 11014708) and
the Chrome relay (receipt #4, block 11031971). Phase 7's read-only replay
check for the Chrome relay returned `NONCE_ALREADY_USED`. See
[QoreBound deployment evidence](../../deployments/QOREBOUND_WALLET.md).
