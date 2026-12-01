# QoreBound

[![Built on QoreChain](https://build.qorechain.io/badge/qorebound.svg)](https://build.qorechain.io/p/qorebound)

QoreBound is a QoreChain Diana extension wallet with local key custody.
It supports reviewed native QOR sends and relays signed BOUNDTEST proposals
through a spending policy enforced by the deployed contract. Both paths have
recorded Diana transactions.
[Migration status](MIGRATION_STATUS.md) · [Diana wallet evidence](deployments/QOREBOUND_WALLET.md)

Build the extension with `npm run extension:build` and load `dist/extension`
with **Load unpacked** at `chrome://extensions`. [Extension setup](apps/extension/README.md)

To build and start the web wallet, run `npm run dev`, then open
[the local wallet](http://127.0.0.1:4173/wallet/). It uses a separate browser
vault and Diana test funds. [Web wallet deployment](apps/web-wallet/README.md)

## Existing Bound payment proof

**Policy-bound payments from encrypted purchase requests.** Bound builds a structured
payment intent. A QoreChain contract enforces the spending policy and anchors a receipt
that an independent verifier can check.

The earlier Bound payment implementation completed its Phases 0–10. The Diana drill confirmed one BOUNDTEST payment after
read-only policy checks, including rejection of classical-only authorization.
See [Phase 8 results](tests/attacks/PHASE8.md#diana-proof) and the
[phase status](docs/PHASE_STATUS.md).

## What Bound is

- The recipient client opens the QoreSeal envelope locally and builds a structured intent.
- The policy kernel applies its asset, recipient, spending and expiry rules.
- The receipt registry anchors evaluated outcomes on Diana.
- The verifier checks public transaction data and registry state.

```mermaid
flowchart LR
    Client[Request client] -->|Sealed invoice| Store[Ciphertext store]
    Store -->|Envelope| Agent[Agent runtime]
    Agent -->|Signed intent| Kernel[Policy kernel and registry]
    Kernel -->|Public evidence| Verifier[Independent verifier]
```

Target network: **QoreChain Diana testnet** (Cosmos chain id `qorechain-diana`,
EVM chain id `9800`). Post-quantum primitives: ML-DSA-87 (FIPS 204) for authorization,
ML-KEM-1024 (FIPS 203) for client-side encryption — always via the official QoreChain
packages (`@qorechain/sdk`, `@qorechain/qoresign`, `@qorechain/qoreseal`, `@qorechain/pqc`).

## Quickstart

Tested with Node.js 26, pnpm 11.25.0 and Foundry 1.5.1.

```sh
git submodule update --init --recursive
pnpm install --frozen-lockfile
pnpm verify
```

Run `pnpm verify --live` to add read-only Diana checks and independently
verify the Phase 8 and Chrome relay payments. Both verification commands
run without wallet credentials. [Evidence and reproduction results](EVIDENCE.md)

### Configure (for phases 2+; unit tests need nothing)

```sh
cp .env.example .env  # then edit; NEVER commit .env
```

Get testnet QOR from the faucet (sign-in required, 100 QOR / 24 h):
[dashboard.qorechain.io/faucet](https://dashboard.qorechain.io/faucet).

The owner account is configured by **mnemonic** (recommended: the ML-DSA-87 key is then
derived from the same phrase) or by **private key + QRC1 recovery code**. All keys are
testnet-only. See [docs/SECRET_HANDLING.md](docs/SECRET_HANDLING.md).

## Repository layout

```text
packages/policy-types   shared types: policy, intent, receipt, rejection codes,
                        canonical serialization + domain-separated hashing
packages/config         environment validation (fails clearly, testnet-only)
packages/crypto-adapter typed post-quantum adapter (Phase 4)
apps/agent-runtime      bounded proposal engine (Phase 6)
apps/verifier           independent receipt verifier (Phase 7)
apps/dashboard          judge walkthrough, testnet status and encrypted request API
contracts/              BoundPolicyKernel + ReceiptRegistry (Solidity, Phase 3)
tests/                  integration (Phase 2+) and attacks (Phase 8)
docs/spec/              the product contract (read PHASES.md first)
docs/SDK_AVAILABILITY.md  verified QoreChain facts: endpoints, versions, APIs
```

## Commands

| Command                     | Purpose                                                        |
| --------------------------- | -------------------------------------------------------------- |
| `pnpm install`              | install dependencies                                           |
| `pnpm verify`               | typecheck, lint, TypeScript and Foundry tests                  |
| `pnpm verify --live`        | core checks plus live read-only tests and receipt verification |
| `pnpm test`                 | unit tests only                                                |
| `npm run dev`               | start the wallet payment app and Diana evidence pages          |
| `pnpm test:live`            | read-only connection tests against Diana                       |
| `pnpm tx:connect`           | send and verify the funded testnet self-transfer               |
| `pnpm typecheck`            | TypeScript strict across all workspaces                        |
| `pnpm lint` / `pnpm format` | ESLint / Prettier                                              |

CI is configured to run the core checks on pushes and pull requests (`.github/workflows/ci.yml`).

## Policy kernel development

From a clone, initialize the pinned Foundry test dependency with
`git submodule update --init contracts/lib/forge-std`. With Foundry installed,
run `forge build --root contracts` and `forge test --root contracts` from the
repository root. The contract tests use an in-memory token and precompile stand-ins.
See [the phase status](docs/PHASE_STATUS.md) for live verification evidence.

## QoreChain references

The [Build Before Q-Day kits](https://github.com/qorechain/build-before-qday)
provide reference patterns for on-chain PQ key lookup and signature verification
(`workshop-2/01-qday-vault`), scoped agent spending
(`workshop-2/02-pq-agent`) and registered recipient keys with client-side
encryption (`workshop-3/01-qoreseal`). Bound uses its own policy, intent and
receipt design.

## Documentation

- [Submission brief](docs/SUBMISSION.md) maps the category criteria to Diana evidence.
- [Security](SECURITY.md) describes reporting and secret handling.
- [AI usage](AI_USAGE.md) records development assistance and operator verification.
- [Evidence](EVIDENCE.md) maps claims to tests and on-chain records.
- [Deployments](DEPLOYMENTS.md) lists contract addresses and deployment blocks.
- [Threat model](THREAT_MODEL.md) describes the security scope and limits.
- [docs/spec/PHASES.md](docs/spec/PHASES.md) — mandatory phase gates (start here)
- [docs/spec/MASTER_PROMPT.md](docs/spec/MASTER_PROMPT.md) — operating contract
- [docs/SDK_AVAILABILITY.md](docs/SDK_AVAILABILITY.md) — QoreChain SDK/primitive availability, live-verified
- [docs/SECRET_HANDLING.md](docs/SECRET_HANDLING.md) — key and plaintext handling policy
- [BLOCKERS.md](BLOCKERS.md) — open blockers and tracking items
- [docs/PHASE_STATUS.md](docs/PHASE_STATUS.md) — phase-by-phase status record

## License

MIT — see [LICENSE](LICENSE).
