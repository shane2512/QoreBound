# Bound

**Verifiable autonomy for private payments.** An AI agent proposes confidential supplier
payments; a QoreChain-anchored policy decides; every result is independently verifiable —
even when the agent's classical key is stolen.

> Status: Phases 0–6 complete. See the [phase status](docs/PHASE_STATUS.md) and [Diana agent payment evidence](deployments/PHASE6.md).

## What Bound is

Bound makes autonomous agents accountable without exposing private business data:

- the **agent** proposes (a structured intent, never a raw transfer),
- the **on-chain policy kernel** decides (limits live on QoreChain, not in agent code),
- **QoreChain records** (hybrid secp256k1 + ML-DSA-87 signatures, verifiable receipts),
- the **independent verifier** checks (it never trusts the agent runtime).

Target network: **QoreChain Diana testnet** (Cosmos chain id `qorechain-diana`,
EVM chain id `9800`). Post-quantum primitives: ML-DSA-87 (FIPS 204) for authorization,
ML-KEM-1024 (FIPS 203) for client-side encryption — always via the official QoreChain
packages (`@qorechain/sdk`, `@qorechain/qoresign`, `@qorechain/qoreseal`, `@qorechain/pqc`).

## Quickstart

Requirements: Node.js ≥ 20.16 (22+ recommended), pnpm ≥ 9 (developed with 11.25).

```sh
pnpm install          # install workspace dependencies
pnpm verify           # typecheck + lint + unit tests (no network, no keys needed)
```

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
packages/receipt-format receipt canonicalization (Phase 7)
apps/agent-runtime      bounded proposal engine (Phase 6)
apps/verifier           independent receipt verifier (Phase 7)
apps/dashboard          operator/judge UI (Phase 10)
contracts/              PolicyAccount + ReceiptRegistry (Solidity, Phase 3)
tests/                  integration (Phase 2+) and attacks (Phase 8)
docs/spec/              the product contract (read PHASES.md first)
docs/SDK_AVAILABILITY.md  verified QoreChain facts: endpoints, versions, APIs
```

## Commands

| Command                     | Purpose                                                     |
| --------------------------- | ----------------------------------------------------------- |
| `pnpm install`              | install dependencies                                        |
| `pnpm verify`               | typecheck + lint + unit tests (the reproducible core check) |
| `pnpm test`                 | unit tests only                                             |
| `pnpm dashboard:dev`        | serve live network status on 127.0.0.1:4173                 |
| `pnpm test:live`            | read-only connection tests against Diana                    |
| `pnpm tx:connect`           | send and verify the funded testnet self-transfer            |
| `pnpm typecheck`            | TypeScript strict across all workspaces                     |
| `pnpm lint` / `pnpm format` | ESLint / Prettier                                           |

CI runs the same pipeline on every push/PR (`.github/workflows/ci.yml`).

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

- [docs/spec/PHASES.md](docs/spec/PHASES.md) — mandatory phase gates (start here)
- [docs/spec/MASTER_PROMPT.md](docs/spec/MASTER_PROMPT.md) — operating contract
- [docs/SDK_AVAILABILITY.md](docs/SDK_AVAILABILITY.md) — QoreChain SDK/primitive availability, live-verified
- [docs/SECRET_HANDLING.md](docs/SECRET_HANDLING.md) — key and plaintext handling policy
- [BLOCKERS.md](BLOCKERS.md) — open blockers and tracking items
- [docs/PHASE_STATUS.md](docs/PHASE_STATUS.md) — phase-by-phase status record

## License

MIT — see [LICENSE](LICENSE).
