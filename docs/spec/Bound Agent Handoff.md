# QoreBound Agent Handoff

Read these files in this order:

1. `MASTER_PROMPT.md` — operating instructions and definition of done.
2. `PHASES.md` — mandatory Phase 0 through Phase N execution gates.
3. `WALLET_PRODUCT_SPEC.md` — independent-wallet product and consumer flows.
4. `WALLET_ARCHITECTURE.md` — extension contexts, vault and signing boundaries.
5. `WALLET_SECURITY.md` — key custody, extension security and wallet limitations.
6. `WALLET_UI_PROMPT.md` — wallet popup screens and consumer UX.
7. `MIGRATION_STATUS_TEMPLATE.md` — required current-codebase migration record.
8. `PRODUCT_SPEC.md` — existing product requirements to reuse or refactor.
9. `FRONTEND_PROMPT.md` — existing consumer-first frontend requirements.
10. `ARCHITECTURE.md` — shared agent, receipt and threat architecture.
11. `CRYPTO_POLICY.md` — encryption, signatures, commitments and receipt rules.
12. `ONCHAIN_SPEC.md` — policy kernel, events and contract checks.
13. `AGENT_RUNTIME.md` — agent authority, tools and compromise behavior.
14. `THREAT_MODEL.md` — adversaries, invariants and attack matrix.
15. `TEST_PLAN.md` — unit, integration, adversarial and evidence requirements.
16. `IMPLEMENTATION_PLAN.md` — repository layout and phase implementation notes.
17. `DEMO_SCRIPT.md` — judge-facing live demonstration.
18. `DELIVERY_CHECKLIST.md` — final submission gate.
19. `AI_USAGE_TEMPLATE.md` and `README_TEMPLATE.md` — repository documents to complete.

## First response expected from the coding agent

Before writing code, return:

- current status: `Phase 0 — Understand, verify and freeze scope`, marked `INCOMPLETE`,
- confirmed understanding of the product thesis,
- QoreChain SDK and primitive availability findings,
- proposed repository tree,
- implementation risks and blockers,
- the smallest vertical slice to implement first.

Do not begin by generating a large amount of boilerplate. Complete each phase and provide its exit evidence before moving to the next phase. Build the real vertical slice first.
