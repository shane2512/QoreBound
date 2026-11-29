# Bound Agent Handoff

Read these files in this order:

1. `MASTER_PROMPT.md` — operating instructions and definition of done.
2. `PHASES.md` — mandatory Phase 0 through Phase N execution gates.
3. `PRODUCT_SPEC.md` — product, user and demo requirements.
4. `ARCHITECTURE.md` — components, trust boundaries and data flow.
5. `CRYPTO_POLICY.md` — encryption, signatures, commitments and receipt rules.
6. `ONCHAIN_SPEC.md` — policy kernel, events and contract checks.
7. `AGENT_RUNTIME.md` — agent authority, tools and compromise behavior.
8. `THREAT_MODEL.md` — adversaries, invariants and attack matrix.
9. `TEST_PLAN.md` — unit, integration, adversarial and evidence requirements.
10. `IMPLEMENTATION_PLAN.md` — repository layout and phase implementation notes.
11. `DEMO_SCRIPT.md` — judge-facing live demonstration.
12. `DELIVERY_CHECKLIST.md` — final submission gate.
13. `AI_USAGE_TEMPLATE.md` and `README_TEMPLATE.md` — repository documents to complete.

## First response expected from the coding agent

Before writing code, return:

- current status: `Phase 0 — Understand, verify and freeze scope`, marked `INCOMPLETE`,
- confirmed understanding of the product thesis,
- QoreChain SDK and primitive availability findings,
- proposed repository tree,
- implementation risks and blockers,
- the smallest vertical slice to implement first.

Do not begin by generating a large amount of boilerplate. Complete each phase and provide its exit evidence before moving to the next phase. Build the real vertical slice first.
