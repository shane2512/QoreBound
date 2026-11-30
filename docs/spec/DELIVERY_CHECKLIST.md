# Bound Delivery Checklist

## Phase completion

- [x] `PHASES.md` is included in the repository.
- [ ] Phase 0 through Phase N have explicit status records.
- [x] Every completed phase has its required exit evidence.
- [x] No later phase is marked complete while an earlier phase is incomplete.
- [x] Open blockers are recorded instead of being presented as completed features.

## Public repository

- [ ] Repository is public.
- [ ] MIT or Apache-2.0 license is detected by GitHub.
- [ ] No credentials, private keys or real funds are committed.
- [x] Local history shows project development during the event.
- [x] QoreChain kits and dependencies are credited in the README.

## Product

- [ ] QoreX wallet connection works.
- [x] QoreChain testnet is clearly identified.
- [x] Policy creation works in the testnet proof script.
- [x] Client-side encryption works.
- [x] Agent proposal works.
- [x] On-chain policy enforcement works.
- [x] Valid transaction succeeds.
- [x] Unauthorized intent is rejected in a Diana read-only call.
- [x] Receipt is anchored or linked to a confirmed transaction.
- [x] Independent verifier works.

## Post-quantum requirements

- [x] Official ML-KEM-1024 flow is used for encrypted payloads where required.
- [x] Official ML-DSA binding/authentication flow is used where required.
- [x] Classical-only fallback fails closed.
- [x] Parameter names and SDK versions are documented.

## Attack evidence

- [x] Classical-only authorization is rejected in the disposable-wallet drill.
- [x] Wrong-recipient attack is rejected.
- [x] Over-limit attack is rejected.
- [x] Replay is rejected.
- [x] Expiry is rejected.
- [x] Policy-hash tampering is rejected.
- [ ] No plaintext appears in backend logs.

## Documentation

- [x] README has a 30-second explanation.
- [x] README has architecture diagram.
- [x] README has quickstart.
- [x] README has test commands.
- [x] README links to testnet evidence.
- [x] `ARCHITECTURE.md` exists.
- [x] `THREAT_MODEL.md` exists.
- [x] `SECURITY.md` exists.
- [x] `AI_USAGE.md` records development assistance and operator review.
- [x] `EVIDENCE.md` maps claims to tests or transactions.
- [x] `DEPLOYMENTS.md` records contract addresses and chain IDs.
- [x] Featured image is ready to upload.
- [ ] Confirm category treatment of the EVM spending kernel.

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
