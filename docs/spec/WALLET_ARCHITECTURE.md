# QoreBound Independent Wallet Architecture

## System view

```text
┌─────────────────────────────────────────┐
│ QoreBound Extension UI                  │
│ popup · onboarding · activity · agents  │
└───────────────────┬─────────────────────┘
                    │ typed messages
┌───────────────────▼─────────────────────┐
│ Background Service Worker               │
│ vault · policy · request router         │
└───────┬─────────────┬─────────────┬─────┘
        │             │             │
┌───────▼──────┐ ┌────▼───────┐ ┌───▼────────────┐
│ Local Vault  │ │ Firewall   │ │ Agent Manager  │
│ keys/lock    │ │ decode/risk│ │ capabilities   │
└───────┬──────┘ └────┬───────┘ └───┬────────────┘
        │             │             │
        └─────────────▼─────────────┘
              QoreChain Adapter
                    │
              QoreChain Testnet
```

## Extension contexts

### Popup

Consumer-facing wallet screens. It can request operations from the background worker but does not hold raw private keys in long-lived UI state.

### Options page

Advanced settings, permission management, connected-site revocation, recovery guidance and evidence export.

### Background service worker

Coordinates vault access, transaction requests, policy checks, signing and broadcasts. It must lock on inactivity and clear sensitive memory after operations where practical.

### Content script

Minimal bridge only. It should not scrape page content, collect analytics or request broad host permissions unnecessarily.

### In-page provider

Expose only the documented QoreChain dApp provider interface. Do not expose private keys or internal wallet state.

## Package boundaries

- `vault`: encrypted storage, lock state, key lifecycle and recovery interfaces.
- `qorechain-adapter`: chain ID, account, balance, transaction construction, PQC signing and broadcast.
- `transaction-decoder`: supported message and contract-call decoding.
- `policy-engine`: local agent and dApp policy checks.
- `agent-manager`: capability creation, revocation, budget and expiry.
- `receipt-verifier`: transaction and policy evidence verification.
- `extension-ui`: presentation only; never make security decisions in React components.

## Signing flow

1. A dApp or agent sends a request.
2. The background worker identifies the origin and request source.
3. The transaction decoder parses the request.
4. The policy engine evaluates the request.
5. The UI displays the result and asks for explicit user confirmation where required.
6. The vault unlocks only for the signing operation.
7. The QoreChain adapter produces the required official post-quantum signature.
8. The adapter broadcasts and returns the real result.
9. The receipt verifier checks the result.
10. The vault returns to locked state according to the configured policy.

## Independence boundary

QoreBound owns key generation, encrypted local storage, signing and UI. QoreX is not called to sign QoreBound’s own transactions. QoreBound may connect to QoreX as an external wallet only in a separate interoperability test mode, clearly labeled.

## Extension permissions

Request the minimum Manifest V3 permissions needed for storage, tabs or messaging. Avoid arbitrary host permissions. Every permission must be documented in `SECURITY.md`.

## Data storage

Store encrypted vault data, policies, non-sensitive preferences and encrypted activity metadata locally. Never store plaintext seed phrases, raw private keys, invoice plaintext or unnecessary browsing history.

## Failure boundaries

- Unsupported message: refuse to sign.
- Unknown network: refuse to sign.
- Missing PQC capability: refuse protected signing.
- Locked vault: ask the user to unlock.
- Policy engine unavailable: fail closed.
- RPC unavailable: show pending/unknown, never success.
- Verifier unavailable: show incomplete evidence, never verified.
