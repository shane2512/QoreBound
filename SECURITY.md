# Bound security

Bound is a testnet demonstration for QoreChain Diana. The protected path is
one allowance-backed ERC-20 transfer through the configured policy kernel.
The kernel requires the registered ML-DSA-87 key and enforces policy, expiry
and nonce constraints. The CLI additionally uses a scoped Diana EVM window.
The independent verifier checks public transaction and registry evidence
through the configured RPC. [Threat model](THREAT_MODEL.md) · [Evidence](EVIDENCE.md)

Invoice plaintext stays on the encrypting client and inside the approved
recipient's runtime. The request API accepts the encrypted envelope and its
commitment. The public receipt exposes the fields needed to verify execution.
[Testnet deployments](DEPLOYMENTS.md)

Use the repository host's private vulnerability-reporting channel if available.
Include affected commit, relevant testnet transaction or block, and a
redacted description. Keep testnet mnemonics, seeds, private keys, recovery
codes, decrypted invoice contents and wallet exports out of all reports.
[Secret handling](docs/SECRET_HANDLING.md)
