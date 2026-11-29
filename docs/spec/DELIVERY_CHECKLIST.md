# Bound Delivery Checklist

## Phase completion

- [ ] `PHASES.md` is included in the repository.
- [ ] Phase 0 through Phase N have explicit status records.
- [ ] Every completed phase has its required exit evidence.
- [ ] No later phase is marked complete while an earlier phase is incomplete.
- [ ] Open blockers are recorded instead of being presented as completed features.

## Public repository

- [ ] Repository is public.
- [ ] MIT or Apache-2.0 license is detected by GitHub.
- [ ] No credentials, private keys or real funds are committed.
- [ ] Commits show original work during the event.
- [ ] Open-source dependencies are credited.

## Product

- [ ] QoreX wallet connection works.
- [ ] QoreChain testnet is clearly identified.
- [ ] Policy creation works.
- [ ] Client-side encryption works.
- [ ] Agent proposal works.
- [ ] On-chain policy enforcement works.
- [ ] Valid transaction succeeds.
- [ ] Unauthorized transaction fails.
- [ ] Receipt is anchored or linked to a confirmed transaction.
- [ ] Independent verifier works.

## Post-quantum requirements

- [ ] Official ML-KEM-1024 flow is used for encrypted payloads where required.
- [ ] Official ML-DSA binding/authentication flow is used where required.
- [ ] Classical-only fallback fails closed.
- [ ] Parameter names and SDK versions are documented.

## Attack evidence

- [ ] Classical-key-compromise scenario is demonstrated.
- [ ] Wrong-recipient attack is rejected.
- [ ] Over-limit attack is rejected.
- [ ] Replay is rejected.
- [ ] Expiry is rejected.
- [ ] Policy-hash tampering is rejected.
- [ ] No plaintext appears in backend logs.

## Documentation

- [ ] README has a 30-second explanation.
- [ ] README has architecture diagram.
- [ ] README has quickstart.
- [ ] README has test commands.
- [ ] README links to testnet evidence.
- [ ] `ARCHITECTURE.md` exists.
- [ ] `THREAT_MODEL.md` exists.
- [ ] `SECURITY.md` exists.
- [ ] `AI_USAGE.md` exists if competing for Best AI-Native Build.
- [ ] `EVIDENCE.md` maps claims to tests or transactions.
- [ ] `DEPLOYMENTS.md` records contract addresses and chain IDs.

## Video

- [ ] Maximum three minutes.
- [ ] Shows real working product.
- [ ] Shows one valid transaction.
- [ ] Shows independent verification.
- [ ] Shows the attack and rejection.
- [ ] Shows repository and verification command.
- [ ] Does not make unsupported security claims.

## Final narrative

Use this closing statement:

> Bound does not ask judges to trust an AI agent. It gives the agent limited authority, encrypts the data it handles, enforces the limits on-chain and produces receipts that an independent verifier can check.
