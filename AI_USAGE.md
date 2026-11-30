# AI usage

## Development workflow

OpenAI Codex assisted with the repository implementation, regression tests,
Diana proof scripts, dashboard and documentation. The operator supplied the
project goals, phase gates and official kit references, funded disposable
testnet wallets, ran the live proofs, reproduced verification from a fresh
checkout and confirmed the browser walkthrough.

## Generated work and review evidence

| Work                                             | Review evidence                                                                                                      |
| ------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------- |
| Policy kernel, registry and authorization checks | Solidity regression tests and the operator's confirmed Phase 3 and Phase 8 results                                   |
| Envelope and intent adapters                     | Official QoreChain packages, signature and envelope tests, and Diana key enrollment                                  |
| Independent receipt verifier                     | Unit tests for valid, rejected, altered and incomplete evidence, and the operator's verification of receipts 2 and 3 |
| Judge dashboard and runbook                      | Rendering tests and operator confirmation of live verification and the replay in a browser                           |

The dated phase records identify the runs and distinguish fixture-based
checks, simulations and confirmed transactions. These runs are the recorded
review evidence. [Phase status](docs/PHASE_STATUS.md) · [Evidence](EVIDENCE.md)

The payment runtime processes a structured purchase request deterministically.
Codex's role was in development. Signing, encryption and authorization use
the repository's pinned QoreChain libraries and chain primitives. The planned
checks fail closed when required signing or chain evidence is unavailable.

## Reproduce the checks

Run pnpm verify after a frozen dependency install and submodule setup. Use
pnpm verify --live to include read-only Diana checks and verify receipt 3.
[Quickstart](README.md#quickstart)
