# QoreChain SDK & Primitive Availability Report — Phase 0

Verified 2026-11-29 against primary sources: official npm registry metadata,
package type definitions (`@qorechain/evm@0.14.0`, `@qorechain/sdk@0.14.0`,
`@qorechain/qoreseal@0.1.0`, `@qorechain/qoresign@0.2.0`, `@qorechain/pqc@0.2.3`),
docs.qorechain.io, build.qorechain.io, github.com/qorechain/build-before-qday,
and live probes of the Diana testnet. All live facts were re-probed the same day.

## 1. Network (live-verified 2026-11-29)

| Fact                                  | Value                                                                                                 | Source                                             |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| Cosmos chain ID                       | `qorechain-diana`                                                                                     | REST `node_info.network`, docs, SDK preset         |
| EVM chain ID                          | `9800` (`0x2648` via `eth_chainId`)                                                                   | live JSON-RPC, ethereum-lists registry, SDK preset |
| REST (LCD)                            | `https://api-testnet.qore.host`                                                                       | live HTTP 200                                      |
| Consensus RPC                         | `https://rpc-testnet.qore.host`                                                                       | docs + workshop repo                               |
| EVM JSON-RPC                          | `https://evm-testnet.qore.host`                                                                       | live JSON-RPC 200                                  |
| EVM WS                                | `wss://evm-ws-testnet.qore.host`                                                                      | SDK chain def                                      |
| Node version                          | Cosmos SDK-based, node `0.38.26`                                                                      | REST node_info                                     |
| Chain version                         | v3.2.9 applied at height 10,424,000                                                                   | REST applied_plan                                  |
| Latest height at probe                | 10,967,7xx                                                                                            | REST + JSON-RPC                                    |
| Avg block time                        | ≈ 1.4 s (measured over 6 blocks)                                                                      | live JSON-RPC                                      |
| Base fee / gas price                  | 100 gwei base, 112.5 gwei suggested                                                                   | live JSON-RPC                                      |
| Native denom                          | `uqor` (10^6 per QOR); EVM gas in wei (10^12 wei = 1 uqor)                                            | REST evm params, SDK docs                          |
| Faucet                                | https://dashboard.qorechain.io/faucet — sign-in, 100 QOR / 24 h                                       | official workshop repo                             |
| Explorer                              | https://explore.qore.network (switch to Testnet); tx URLs `…/tx/<hash>`                               | official workshop repo                             |
| fUSD / fETH / fBTCTest                | zero-value test tokens named on build.qorechain.io/kits; contract addresses not yet found (open item) | kits page                                          |
| Public explorer config in SDK presets | `explorerUrl` left undefined on purpose; apps supply it                                               | SDK types                                          |

## 2. Protocol security features (REST `protocol_features`, live — all enabled)

`evm-pqc-authorisation-window`, `evm-pqc-window-targets`, `pqc-sign-bytes-v2`,
`pqc-kem-registry`, `abstractaccount-spending-policy`,
`abstractaccount-spending-rule-bounds`, `pqc-registration-ends-evm-consent`,
`pqc-verify-once-per-signer`, `pqc-verify-gas-calibrated`,
`evm-unprotected-tx-refusal`, `evm-precompile-window-scope`,
`evm-window-usable-key`, `pqc-degenerate-key-refused`.

## 3. Active EVM precompiles (REST `cosmos/evm/vm/v1/params`, live)

`0x…0901` crossVmBridge, `0x…0C01` rlConsensusParams (live call returned
`5000, 100, 4, 1`), `0x…0a01` pqcVerify, `0x…0a02` pqcKeyStatus
(live call for an unregistered address returned `false, 0, 0x`).

- `IQorePQC.pqcVerify(bytes pubkey, bytes signature, bytes message) view returns (bool)`
  — ML-DSA-87: 2592-byte key, 4627-byte signature.
- `IQorePQC.pqcKeyStatus(address account) view returns (bool registered, uint8 algorithmId, bytes pubkey, bool possessionProven)`
  — reads the chain's own key registry; the contract must use this, never a
  frontend-supplied key.

## 4. Official packages (npm registry metadata, 2026-11-29)

| Package                                                           | Version             | License    | Role for Bound                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| ----------------------------------------------------------------- | ------------------- | ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@qorechain/sdk`                                                  | 0.14.0 (2026-11-12) | Apache-2.0 | Network presets, `deriveUnifiedAccount` (one secp256k1 key + derived ML-DSA-87 pair), `EthNativeSigner` (hybrid/classical sign modes), `signAndBroadcastHybrid`, `TxClient`, message codecs (`MsgRegisterPQCKeyV2`, `MsgRegisterKEMKey`, `MsgOpenEVMWindow`, `MsgCloseEVMWindow`), `openEvmWindowMsg`, `buildRegisterPqcKeyMsg`, `signProofOfPossession`, `ensurePqcRegistered`, `fetchPqcStatus`, `fetchSpendingRules`, authenticator module (`linkAuthenticatorMsgs`, `buildPhantomExecuteCosmos`, `fetchAuthNonce`, `revokeAuthenticatorMsg`), `requestFaucet` (needs faucet URL), explorer URL helpers |
| `@qorechain/evm`                                                  | 0.14.0              | Apache-2.0 | viem adapter, `qorechainTestnet` chain def, `createEvmClient`, `evmAccountFromPrivateKey`, ERC-20 helpers, `precompiles.pqcVerify/pqcKeyStatus`, and the `./window` subpath: `evmWindowStatus`, `openEvmWindowMessage`, `evmWindowCost`, `classifyEvmWindowRejection`, `toQorAddress`/`toEvmAddress`                                                                                                                                                                                                                                                                                                       |
| `@qorechain/qoresign`                                             | 0.2.0               | Apache-2.0 | Hybrid secp256k1+ML-DSA-87 signing/verification, `signMessage`/`verifyMessage` (domain-separated, SIWQ), `inspectTransaction` (reports `tier: pqc / enrollment / shake / classical`), `verifyMessageWithChain`, `resolveSignBytesVersion`, `fetchPqKeyStatus`, `fetchEvmWindow`, simulation/broadcast helpers                                                                                                                                                                                                                                                                                              |
| `@qorechain/qoreseal`                                             | 0.1.0               | Apache-2.0 | ML-KEM-1024 (FIPS 203) envelopes to QoreChain accounts: `seal`/`open` with `aad`, `chainId`+`purpose` KDF binding, recipient cards signed with QoreSign (ML-DSA key binding), `sealToAddresses` resolving keys from the on-chain registry, `MsgRegisterKEMKey` builder                                                                                                                                                                                                                                                                                                                                     |
| `@qorechain/pqc`                                                  | 0.2.3               | Apache-2.0 | Raw NIST primitives: `mldsa87` (deterministic default), `mlkem1024`, `shake256`, `hybridSignBytesV2`, batch verify. Backed by `@noble/post-quantum`                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `@qorechain/qorex-types`                                          | 0.1.0               | Apache-2.0 | QoreX injected-provider types + EIP-6963 detection                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `@qorechain/qorex-wallet-mock`                                    | 0.1.0               | Apache-2.0 | Test double with **real hybrid ML-DSA-87 signing on testnet** — enables reproducible E2E tests                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `@qorechain/qorex-rainbowkit` / `-interchain-kit` / `-cosmos-kit` | 0.1.0               | Apache-2.0 | QoreX connectors for wagmi/RainbowKit/cosmos-kit frontends                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `@qorechain/wallet-adapter`                                       | 0.6.0               | Apache-2.0 | Adds ML-DSA-87 hybrid layer to Keplr/Leap/Cosmostation                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `@qorechain/react`                                                | 0.14.0              | Apache-2.0 | React hooks incl. PQC key status                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `@qorechain/chain-bridge`                                         | 0.2.3               | Apache-2.0 | Server-side contract deployment on the three VMs (dashboard backend deploy path)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `create-qorechain-dapp`                                           | 0.14.0              | Apache-2.0 | Scaffolder (EVM Solidity / full-stack web / rollup templates)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `@qorechain/mcp`, `@qorechain/qore-cli`                           | 0.1.x               | Apache-2.0 | Read-only chain access for AI assistants; never sign                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |

Python/Rust/Go/Java bindings exist for sdk, pqc, qoresign, qoreseal (same versions
cross-language, byte-compatible test vectors).

## 5. Key-binding / transaction model (docs + SDK types)

- **Unified account:** `deriveUnifiedAccount(mnemonic, index)` — HD `m/44'/60'/0'/0/{index}`
  secp256k1 (eth-native: keccak address shared across `qor1…`/`0x…`), ML-DSA-87 pair derived
  deterministically from `shake256("qorechain:pqc:v1|" + cosmos + "|" + mnemonic, 32)`.
  With a raw private key instead: `unifiedAccountFromSeed(seed, { recoveryCode })` (QRC1 code).
- **Registration:** `MsgRegisterPQCKeyV2` with proof of possession
  (`qorechain-pqc-pop-v1|chain|alg|account|hex-pubkey`, signed by the ML-DSA-87 key).
  It is the ONE message accepted with a classical signature only (bootstrap-exempt);
  on testnet v3.2.8+ a new account's first tx must be this registration. Fee ≈ 0.09 QOR,
  docs suggest gas ~600,000. Idempotent helper: `ensurePqcRegistered`.
  After registration every native tx must be hybrid-signed; enforcement event
  `pqc_hybrid_verify` with `status=verified`.
- **EVM authorization window (the chain's native spending scope):** an EVM tx is admitted
  only from an account with a registered ML-DSA-87 key AND a live window opened by
  `MsgOpenEVMWindow` on the native lane, hybrid-signed. "The classical key alone can never
  authorise EVM spending." Fields: `blocks` (duration in blocks; max 17,280 ≈ 5 h testnet),
  `maxTxs` (max 1,000), `maxValue` in uqor (value **plus fees**, wei→uqor rounds up),
  `nativeOnly`, `allowedTargets` (≤16 recipients; v3.2.3+). Scope v3.2.8: validators,
  stakingValidators, ibcReceivers. Opening advances the unified nonce (open → read nonce → sign).
  Closing: `MsgCloseEVMWindow`, effective same block. Rotating/re-registering the PQC key
  closes the window. Rejection classes: `no-pqc-key`, `no-window`, `exhausted`, `invalid`.
- **Abstract-account authenticators (the chain's smart-account spending rules):**
  owner links a third-party key (e.g. ed25519 agent key) via `linkAuthenticatorMsgs`
  with `permissions` (e.g. `["send"]`), `expiryUnix`, label, and a `spendingRule`
  (`perTxLimit`, `dailyLimit`, `allowedDenoms`, per linked key). The agent signs each
  request with its own key; a gas wallet relays it (`buildPhantomExecuteCosmos`);
  `fetchAuthNonce` provides replay protection; `revokeAuthenticatorMsg` kills the link
  in one tx. Chain refused results still consume the nonce (no replay). Docs guide:
  docs.qorechain.io/sdk/guides/authenticators.
- **Sign-bytes form:** both networks verify **v2** (`pqc-sign-bytes-v2` feature enabled).
  `resolveSignBytesVersion` reads the feature switch first; `hybridSignBytesV2(chainId, b0, auth)`
  is the builder. EVM-lane txs carry no PQC layer themselves — their authority comes from
  the hybrid-signed window; `inspectTransaction` reports tier `pqc` vs `classical`.
- **KEM registry:** `MsgRegisterKEMKey { sender, algorithm_id: 2 (ML-KEM-1024), public_key }`,
  hybrid-signed, requires the ML-DSA-87 key. Read: `GET /qorechain/pqc/v1/kem/{address}`;
  ML-DSA key read: `GET /qorechain/pqc/v1/account/{address}`.

## 6. QoreSeal envelope facts (type definitions)

`seal({ chainId, purpose, recipients, plaintext, aad?, mode? })` /
`open({ chainId, purpose, envelope, keys, aad? })` — HKDF info
`"qorechain-kem-v1|" + chainId + "|" + purpose`; hybrid mode = ML-KEM-1024 + X25519
(shared secret `SHA3-256("qorechain-qoreseal-hybrid-v1" || ssMlkem || ssX25519 || ctX || pkX)`).
`aad` is authenticated-but-not-encrypted — this is the official primitive for binding
policy ID / nonce / expiry / recipient into the envelope. Envelopes are NOT signed and
only the payload is confidential (addresses/amounts stay public) — documented honestly.
Recipient cards (`verifyRecipientCard`) verify the ML-KEM key against the chain registry
AND an ML-DSA-87 signature — the official "registered recipient keys + ML-DSA key binding"
flow of the Encrypted Apps track. `KEM_KEY_NOT_REGISTERED` fails closed.

## 7. Track requirements (build.qorechain.io/prizes + /rules, retrieved 2026-11-29)

**Post-Quantum AI Agents (team ≤ 4):** "Scoped EVM window; transaction, value, duration
and target limits; smart-account spending rules; authenticated messaging."

Mapping to QoreChain primitives (no custom invention needed):

| Track requirement            | Official primitive                                                                                                      |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Scoped EVM window            | `MsgOpenEVMWindow` / `MsgCloseEVMWindow`, `evmWindowStatus`                                                             |
| Transaction limit            | window `maxTxs`                                                                                                         |
| Value limit                  | window `maxValue` (value+fees, uqor)                                                                                    |
| Duration limit               | window `blocks` (block count)                                                                                           |
| Target limits                | window `allowedTargets` (≤16)                                                                                           |
| Smart-account spending rules | abstract-account authenticator `spendingRule` (per-tx / daily limits, denoms, expiry, revoke)                           |
| Authenticated messaging      | QoreSign `signMessage`/`verifyMessage` (hybrid, domain-separated) + `verifyMessageWithChain` against the registered key |

**Encrypted Apps track overlap (also satisfied):** "ML-KEM-1024 encryption, registered
recipient keys, ML-DSA key binding, client-side encryption and decryption" — QoreSeal
`seal`/`open` + on-chain KEM registry + signed recipient cards, all client-side.

**Submission rules:** public repo (MIT/Apache-2.0), README, featured image, video ≤ 3 min,
testnet address(es); kits credited in README; submission deadline 2026-12-02 23:59 UTC.

## 8. Direct support vs. adapter

Directly supported (use as-is): everything in §4–§6. The Bound crypto adapter is a thin
typed wrapper around `@qorechain/qoreseal` + `@qorechain/qoresign` + `@qorechain/pqc`;
it exposes `unsupported`-style typed errors and never implements a primitive itself.

Adapter-level work (composition, not invention):

1. Intent document + canonical serialization (Bound-defined JSON, SHA3-256/SHAKE-256 hash) —
   signed with QoreSign `signMessage` (hybrid ML-DSA-87, domain-separated), verified
   on-chain via the `pqcVerify` precompile.
2. PolicyAccount contract (Solidity 0.8.28, Foundry, per the official vault template)
   enforcing recipient/asset/amount/expiry/nonce/execution-count + `pqcVerify` against
   `pqcKeyStatus(agent)` — the chain-native pattern from workshop-2/01-qday-vault.
3. Receipt registry contract + events; verifier reads chain via `@qorechain/evm` +
   QoreSign `inspectTransaction` (does not trust the agent runtime).

## 9. Gaps / caveats (honest)

- No public explorer/faucet hostname is baked into SDK presets; we supply
  `https://explore.qore.network` / `https://dashboard.qorechain.io/faucet` via config.
- Faucet requires sign-in (no headless claim path) — documented in README as a manual step.
- fUSD/fETH test-token contract addresses are named on the kits page but addresses were
  not confirmed; demo defaults to native-QOR path (real testnet asset) unless found.
- SVM lane: not open on the network yet — irrelevant to Bound (EVM + native only).
- Public testnet endpoints are rate-limited per IP (official .env.example note).

## Independent extension feasibility

The installed SDK exposes deriveUnifiedAccount and EthNativeSigner. Its
testnet preset reports qorechain-diana and the existing REST and consensus
RPC endpoints. The prior native hybrid transfer confirms this SDK path in
the CLI. A browser extension must still prove it can bundle the required
modules, use the transport in Manifest V3, and independently confirm a
transaction. [Official developer package guide](https://docs.qorechain.io/developer-tools/overview/)
[Existing native proof](../deployments/PHASE2_TX.md)

QoreX's injected provider is a protocol reference for later dApp
interoperability. QoreBound owns its vault and uses the SDK to sign locally.
The published native delegate flow is a candidate for on-chain capability
enforcement. Recipient and target coverage require verification before
automation. [QoreX provider guide](https://docs.qorechain.io/qorex/dapp-integration/)
[Native authenticator guide](https://docs.qorechain.io/sdk/guides/authenticators/)

MV3 workers can terminate between requests. A restarted worker must start
locked. Extension storage will hold a versioned encrypted record. Restrict
storage access to trusted extension contexts. Page scripts and content scripts
are untrusted inputs; neither handles unlock or signs. [Worker lifecycle](https://developer.chrome.com/docs/extensions/develop/concepts/service-workers/lifecycle)
[Storage](https://developer.chrome.com/docs/extensions/reference/api/storage)
[Web Crypto key derivation](https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/deriveKey)
