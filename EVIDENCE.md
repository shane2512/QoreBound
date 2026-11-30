# Bound verification evidence

After installing the pinned dependencies and initializing the Foundry
submodule, run `pnpm verify` for TypeScript, lint, unit tests and Foundry.
`pnpm verify --live` additionally checks Diana connectivity and independently
verifies the published Phase 8 payment. The live checks need RPC access.
Neither command needs wallet credentials or sends transactions.

| Claim                                                                 | Reproducible check                                                                           | Live evidence                                                                                         |
| --------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Diana native transactions support hybrid authorization                | Chain-client connection tests and live network checks                                        | [Phase 2 confirmation](deployments/PHASE2_TX.md)                                                      |
| The kernel enforces policy, signature and replay checks               | [Foundry kernel tests](contracts/test/BoundPolicyKernel.t.sol)                               | [Phase 3 deployment and payment](deployments/PHASE3.md)                                               |
| The TypeScript SDK binds the intent to its signed fields              | [Intent signature tests](packages/crypto-adapter/test/intent.test.ts) and Foundry ABI vector | [Phase 6 agent payment](deployments/PHASE6.md)                                                        |
| A valid ML-KEM-1024 recipient can open the encrypted request          | [Envelope tests](packages/crypto-adapter/test/envelope.test.ts)                              | [Registered recipient and live agent proof](deployments/PHASE6.md)                                    |
| The application request store receives ciphertext and a commitment    | [Request-flow test](packages/crypto-adapter/test/confidential-flow.test.ts)                  | The Phase 6 proof exercised the in-process request store                                              |
| The verifier detects inconsistent evidence and reads receipt outcomes | [Verifier tests](tests/unit/receipt-verifier.test.ts)                                        | [Independent Diana verification of receipt 2](deployments/PHASE6.md#phase-7-independent-verification) |
| An ECDSA-only intent is rejected, then a valid payment can succeed    | [Foundry negative authorization sequence](contracts/test/BoundPolicyKernel.t.sol)            | [Phase 8 read-only checks and paid receipt 3](tests/attacks/PHASE8.md#diana-proof)                    |
| Untrusted memo instructions do not change the approved payment        | [Agent runtime tests](packages/crypto-adapter/test/agent-runtime.test.ts)                    | [Phase 8 memo check](tests/attacks/PHASE8.md#diana-proof)                                             |

Foundry uses local PQC precompile stand-ins. TypeScript tests use the official
cryptographic libraries with test fixtures. The Phase 8 negative evidence
comes from live read-only EVM calls. The positive payment has its own
transaction and receipt.

[Deployments](DEPLOYMENTS.md) · [Threat model and limitations](THREAT_MODEL.md)

## Clean-checkout verification

On November 30, 2026, the operator cloned revision `8d4b8c7` and its pinned
Foundry submodule, installed from the frozen lockfile, and passed typechecking,
lint, 60 TypeScript tests and 26 Foundry tests. `pnpm verify --live` also passed
four Diana connection tests and returned `VALID` for receipt 3 in
[block 11014708](https://explore.qore.network/block/11014708).

| Receipt 3 verification | Value                                                                |
| ---------------------- | -------------------------------------------------------------------- |
| On-chain commitment    | `0xdd76f37236dad63e35b5bdb7fd16c75572ff2ad221d8cd023ef624ee5d2e7f80` |
| Canonical export hash  | `0xfda8fd7898aa3951144ed43ec4b047406a08537c583682fa2ecbe727b1a01a29` |
