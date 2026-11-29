# Bound

## Verifiable autonomy for private payments

Bound lets an AI agent propose and execute confidential supplier payments under a narrow, on-chain policy. The agent cannot exceed the recipient, asset, amount, time or execution limits, and every result is independently verifiable.

## Why it exists

AI agents are becoming capable of moving money, but a wallet key gives an agent too much authority. Bound separates intelligence from authority:

- the agent proposes,
- the policy kernel decides,
- QoreChain records,
- the verifier checks.

## Security thesis

A compromised model, backend or classical agent key must not be able to execute an unauthorized payment or expose the encrypted purchase request.

## Quickstart

Document the exact Node, package manager, QoreChain SDK, wallet, testnet and environment-variable requirements here. Never put real secrets in the README.

## Demo

Link to the three-minute demo and show:

1. policy creation,
2. client-side encrypted request,
3. valid autonomous payment,
4. independent receipt verification,
5. classical-key-compromise attack,
6. rejected unauthorized actions.

## Architecture

Link to `ARCHITECTURE.md` and include the final diagram.

## Build phases

Bound is developed through Phase 0 through Phase N. See `PHASES.md` for the required gates, exit evidence and current status. Do not describe a feature as complete unless its phase status and evidence record support that claim.

## Threat model

Link to `THREAT_MODEL.md`. State clearly what the system does and does not prove.

## Verification

Document the exact one-command verification workflow and provide links to real testnet transactions.

## Status

Separate implemented, partially implemented, simulated and not implemented features. Do not present simulations as live security guarantees.

## License

MIT or Apache-2.0.
