# Bound Test and Verification Plan

## Goal

A judge must be able to verify the central claims without trusting the frontend, AI model or team narrative.

## Test layers

### Unit tests

- Canonical policy serialization.
- Policy hash stability.
- Intent hash stability.
- Receipt serialization.
- Encryption envelope binding.
- Nonce handling.
- Rejection reason mapping.
- Agent structured-output validation.

### Contract tests

- Policy creation.
- Valid intent execution.
- Wrong recipient rejection.
- Over-limit rejection.
- Wrong asset rejection.
- Expiry rejection.
- Replay rejection.
- Invalid signature rejection.
- Classical-only authorization rejection.
- Receipt event emission.

### Integration tests

- Wallet connection.
- Testnet deployment.
- Real hybrid or post-quantum signed transaction.
- Encrypted request creation.
- Agent proposal submission.
- On-chain policy execution.
- Explorer transaction lookup.
- Independent receipt verification.

### Attack tests

Run a disposable attack account through:

1. Classical-key compromise.
2. Wrong recipient.
3. Amount inflation.
4. Token substitution.
5. Expired request.
6. Replay.
7. Policy-hash substitution.
8. Request-commitment substitution.
9. Unauthorized contract target.
10. Prompt injection inside invoice text.

## Evidence format

Every test should return:

```text
case_id
input_summary
expected_outcome
actual_outcome
transaction_hash_or_local_trace
verifier_status
```

## Reproducible command

Provide one documented command such as:

```text
npm run verify
```

It must:

- run unit tests,
- run contract tests,
- validate configuration,
- check deployment metadata,
- verify at least one committed receipt fixture,
- print links to live testnet evidence when configured.

## Evidence matrix

Create a final `EVIDENCE.md` mapping:

| Claim                      | Source                        | Verification               |
| -------------------------- | ----------------------------- | -------------------------- |
| Client-side encryption     | crypto adapter + browser test | ciphertext inspection      |
| Post-quantum authorization | QoreChain SDK call            | signed testnet transaction |
| Amount limit               | policy contract               | over-limit rejection       |
| Recipient limit            | policy contract               | wrong-recipient rejection  |
| Replay protection          | nonce state                   | replay rejection           |
| Classical-key resistance   | attack simulator              | Q-Day drill trace          |
| Receipt integrity          | verifier                      | valid receipt output       |

## Failure policy

A failed test is not hidden. The dashboard and README must distinguish:

- verified,
- rejected as expected,
- unavailable because a network dependency is down,
- not implemented.

Never label an unavailable check as passed.
