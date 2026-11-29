# Bound Threat Model

## Security objective

An autonomous agent may propose actions, but it must not be able to execute actions outside a user-defined policy, even if the AI model, backend, browser UI or classical agent key is compromised.

## Assets

- User funds.
- Confidential invoice and purchase-request plaintext.
- Recipient identity.
- Agent credentials.
- Policy configuration.
- Nonces and receipt history.
- QoreChain transaction integrity.

## Adversaries

### A1: Compromised AI model

The model proposes an unauthorized recipient, amount or token.

Expected result: the on-chain policy rejects the action.

### A2: Compromised agent runtime

The runtime alters an intent, replays a prior intent or submits a fabricated intent.

Expected result: signature, nonce, policy hash and constraint checks reject the action.

### A3: Leaked classical key

The attacker has the classical private key for the disposable drill account.

Expected result: the attacker cannot satisfy the required post-quantum authorization or bypass the account policy.

### A4: Malicious recipient

The recipient address is changed between proposal and execution.

Expected result: recipient binding and policy validation reject the action.

### A5: Replay attacker

An old valid intent is submitted again.

Expected result: nonce or execution counter makes the second submission fail.

### A6: Expiry attacker

A valid intent is submitted after expiry.

Expected result: timestamp check rejects it.

### A7: Data-exfiltration attacker

The backend tries to read the invoice.

Expected result: it sees ciphertext and commitments only.

### A8: UI deception

The frontend claims success without a confirmed chain transaction.

Expected result: the UI derives final state from chain data and the independent verifier.

## Out of scope

- Security of the QoreChain protocol itself.
- Formal proof that an AI model reasons correctly.
- Protection against a compromised user wallet that voluntarily approves an invalid policy.
- Production custody of real funds.
- Side-channel resistance of browser hardware.
- Anonymity of network metadata.

## Security invariants

1. No transfer executes unless the policy kernel approves it.
2. The recipient is bound to the policy and intent.
3. The amount is checked on-chain.
4. The token or asset type is checked on-chain.
5. Every intent contains a unique nonce.
6. Every intent has an expiry.
7. Every receipt commits to the policy and request without storing plaintext.
8. A classical signature alone cannot authorize the protected action.
9. The verifier does not trust the agent runtime.
10. A failed attempt produces auditable evidence.

## Attack test matrix

| Attack                   | Expected result                    | Evidence               |
| ------------------------ | ---------------------------------- | ---------------------- |
| Wrong recipient          | Revert or rejected receipt         | Transaction/revert log |
| Amount above limit       | Revert or rejected receipt         | Transaction/revert log |
| Wrong token              | Revert or rejected receipt         | Transaction/revert log |
| Expired intent           | Revert or rejected receipt         | Timestamp test         |
| Replayed nonce           | Revert or rejected receipt         | Nonce state            |
| Altered policy hash      | Signature/policy failure           | Verifier output        |
| Classical key only       | Post-quantum authorization failure | Q-Day drill log        |
| Backend reads ciphertext | No plaintext available             | Network/log inspection |

## Security communication

Use “post-quantum protected” only when the official QoreChain ML-KEM/ML-DSA implementation is actually used. Do not claim “unbreakable,” “perfect privacy,” or “formal security” without an audit or proof.
