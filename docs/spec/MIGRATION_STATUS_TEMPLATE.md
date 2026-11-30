# QoreBound Migration Status

Use this document in the implementation repository as `MIGRATION_STATUS.md`. Complete it before modifying the existing codebase and update it after each migration phase.

## Current product direction

QoreBound is an independent, QoreChain-first browser-extension wallet with an encrypted local vault, official post-quantum signing, a transaction firewall and bounded AI-agent permissions.

## Component migration table

| Existing component | Decision | New destination | Tests/evidence | Risk |
|---|---|---|---|---|
|  | Keep / Refactor / Remove |  |  |  |

## Required migration decisions

### Existing dashboard

Decide which screens become wallet popup screens, options screens or are removed. Remove enterprise-only assumptions.

### Existing agent runtime

Keep proposal and explanation logic only if it does not hold keys or bypass the policy engine. Refactor direct payment execution into capability-based requests.

### Existing crypto adapter

Verify every primitive against official QoreChain documentation. Remove mock or invented production cryptography from live paths.

### Existing policy contracts

Refactor invoice-specific policy fields into wallet capabilities, agent permissions and transaction constraints where appropriate.

### Existing frontend

Move from invoice dashboard language to consumer wallet language: balance, send, receive, activity, agents and protection.

## Migration gates

- [ ] Existing code inventory complete.
- [ ] No private-key handling is duplicated in UI components.
- [ ] Vault boundary is defined.
- [ ] QoreChain adapter boundary is defined.
- [ ] Transaction firewall sits before signing.
- [ ] Direct unrestricted agent transfer path is removed.
- [ ] Existing tests are mapped to new components.
- [ ] New wallet and attack tests are added.

## Open blockers

| Blocker | Impact | Owner | Next action | Status |
|---|---|---|---|---|
|  |  |  |  |  |

## Phase status

```text
Phase: Phase 0 — Understand, verify and freeze scope
Status: INCOMPLETE
Evidence:
Open blockers:
Next phase:
```
