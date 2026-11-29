# Bound Cryptography and Policy Contract

## 1. Principle

Cryptography protects identity, confidentiality and integrity. The smart-account policy protects authority. Neither replaces the other.

## 2. Required primitives

Use QoreChain’s official documented primitives and exact parameter names. The intended design is:

- ML-KEM-1024 for recipient-bound encryption.
- ML-DSA-87 or the QoreChain-required post-quantum signature profile for authorization.
- Hybrid classical + post-quantum signatures only where the QoreChain SDK requires them.
- Cryptographic hash for policy and ciphertext commitments.

If the SDK exposes different names, create a compatibility adapter and document the mapping.

## 3. Encrypted request envelope

The encrypted request should conceptually contain:

```text
version
recipient_address
recipient_key_id
policy_id
nonce
expiry
ciphertext
ciphertext_commitment
algorithm_identifier
```

The plaintext request must include only what the agent needs. Never place private keys inside the envelope.

The associated authenticated data should bind:

- QoreChain network ID.
- Recipient address.
- Policy ID.
- Request nonce.
- Expiry.
- Algorithm identifier.

Changing any bound field must invalidate decryption or verification.

## 4. Agent intent

Conceptual intent fields:

```text
version
chain_id
policy_id
request_commitment
agent_address
recipient
asset
amount
nonce
valid_after
valid_until
tool_digest
reason_code
```

The signed message must be domain-separated so an intent cannot be replayed on another network or contract.

## 5. Policy hash

The policy hash must commit to every authority-relevant field:

```text
owner
agent identity
recipient
asset
max amount
budget
start time
expiry
execution limit
authentication mode
policy version
```

The contract must not rely on a frontend-generated policy summary. It must recompute or validate the canonical policy hash.

## 6. Receipt

A receipt should contain:

- Receipt version.
- Policy ID and policy hash.
- Request commitment.
- Intent hash.
- QoreChain transaction ID.
- Outcome.
- Rejection reason if failed.
- Nonce.
- Timestamp or block reference.
- Agent identity.
- Verifier version.

Do not put invoice plaintext into an on-chain event.

## 7. Key handling

- Use testnet-only keys.
- Store disposable development secrets outside Git.
- Never display private keys in the dashboard.
- Keep the attack-drill classical key isolated and disposable.
- Make key lifecycle and rotation visible in documentation.

## 8. Failure behavior

If post-quantum signing or encryption is unavailable, the operation must fail closed. Do not silently fall back to classical-only authorization for a protected payment.

## 9. Implementation honesty

The project may use a deterministic mock cryptography provider in local unit tests only if it is clearly labeled and never used for testnet execution. The testnet path must use the official QoreChain implementation.
