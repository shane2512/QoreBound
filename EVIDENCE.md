# Bound verification evidence

After installing the pinned dependencies and initializing the Foundry
submodule, run `pnpm verify` for the extension build, TypeScript, lint,
unit tests and Foundry. `pnpm verify --live` additionally checks Diana
connectivity and independently verifies receipts #3 and #4. The live checks
need RPC access.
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

## QoreBound extension evidence

| Claim                                                                                             | Reproducible check                                                                                                                                                                  | Diana evidence                                                                                          |
| ------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| The local vault encrypts wallet material and enforces unlock and lock boundaries                  | [Extension boundary tests](tests/unit/extension-boundary.test.ts)                                                                                                                   | [Wallet enrollment and native transfer](deployments/QOREBOUND_WALLET.md)                                |
| A dApp can propose a bounded payment and the trusted wallet requires separate review and approval | [Capability tests](tests/unit/extension-agent.test.ts) and [worker tests](tests/unit/extension-sites.test.ts)                                                                       | [Approved native payment](deployments/QOREBOUND_WALLET.md#agent-proposal-approved-in-qorebound)         |
| The wallet relays a signed BOUNDTEST intent through the fixed kernel after explicit approval      | [Kernel input checks](tests/unit/kernel-payment.test.ts), [worker approval](tests/unit/extension-sites.test.ts) and [relay guard](packages/qorechain-adapter/src/kernel-payment.ts) | [Verified Chrome relay, receipt #4](deployments/QOREBOUND_WALLET.md#boundtest-kernel-relay-from-chrome) |
| The independent verifier detects a changed receipt                                                | [Verifier tests](tests/unit/receipt-verifier.test.ts)                                                                                                                               | [Live and tampered receipt checks](deployments/QOREBOUND_WALLET.md#independent-receipt-checks)          |
| Negative authorization leaves an eligible payment usable                                          | [Kernel and extension regression report](tests/attacks/PHASE8.md)                                                                                                                   | [Read-only rejection evidence and receipt #3](tests/attacks/PHASE8.md#diana-proof)                      |

The wallet's BOUNDTEST path uses explicit approval to open a hybrid-signed
native authorization window and a secp256k1 EVM relay transaction carrying
the signed intent. The kernel independently enforces the ERC-20 policy.
Native QOR proposals require user approval in QoreBound.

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

## Current extension revision

The migrated source includes a one-command check for both published EVM
receipts. Diana returned `VALID` for receipts #3 and #4 in independent
read-only checks. The four network integration tests also passed.

On December 1, 2026, the current workspace passed the extension build,
typechecking, lint, and all 105 TypeScript tests. A separate source-only
contract copy compiled all 24 Solidity files with Solc 0.8.28 and passed
all 26 Foundry tests offline.

The operator reproduced the full `pnpm verify --live` run in `D:\Bound`.
All 105 TypeScript tests, 26 Foundry tests, and four Diana integration
tests passed. Both published receipts returned `VALID` with
`outcome: EXECUTED`. The frozen-lockfile install reported
`Already up to date`, so this run used the existing dependency tree.

Fresh installation of the current source still needs confirmation. The
sandbox denied pnpm's project symlink. A subsequent attempt using the
local package cache was stopped by automatic review when it detected an
unrelated Visual Studio telemetry destination. The earlier clean checkout
above covers the earlier commit.

To confirm the current revision, start from a fresh checkout containing
the migration changes and run:

```powershell
git submodule update --init --recursive
pnpm install --frozen-lockfile
pnpm verify --live
```

On Windows, `./scripts/verify-fresh.ps1` creates a separate source copy from
the current working tree, installs the frozen lockfile, and runs the live
verification. Its `-PrepareOnly` mode was verified to exclude local
dependencies, wallet credentials and build output. The network-disabled
install attempt stopped because the local cache lacks registry metadata
required by pnpm's supply-chain policy check.
