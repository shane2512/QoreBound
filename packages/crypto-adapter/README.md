# Bound cryptography adapter

Bound signs the raw 32-byte `intentHash` digest with the official QoreChain SDK
ML-DSA-87 signer in hedged mode. The digest commits to both Diana chain IDs,
the destination kernel, policy ID and hash, request commitment, agent, recipient,
asset, target, amount, nonce, validity range and tool digest. The signer checks
the declared agent and the Diana domain before using the secret key. It aborts
when post-quantum signing fails.

`verifyIntentSignature` verifies the message against a supplied public key.
The policy kernel is the authority for checking key ownership, current
registration, proof of possession and policy constraints. The workspace tests
use the real SDK and ephemeral keys for ML-DSA-87 and classical signatures.

The official `@qorechain/qoreseal@0.1.0` package resolves the Diana recipient's
ML-KEM-1024 and ML-DSA-87 public keys and validates the signed recipient card.
The adapter requires hybrid ML-KEM-1024 and X25519 encryption with the purpose
`bound-purchase-request-v1`. Authenticated data binds both Diana chain IDs,
the recipient, policy, nonce, expiry and algorithm. The sender and approved
recipient run encryption and decryption locally. Only public key lookups
reach Diana. The tests use the real QoreSeal package and HTTP registry fixtures.
[QoreChain Kits](https://build.qorechain.io/kits) · [QoreSeal documentation](https://docs.qorechain.io/developer-tools/qoreseal/)
