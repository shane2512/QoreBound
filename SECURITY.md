# Bound security

## QoreBound extension foundation

The extension requests the Chrome storage permission only. The background
worker restricts local storage to trusted extension contexts and accepts vault
status and lock requests only from its own popup. The versioned vault encrypts
with Web Crypto AES-256-GCM and a password-derived PBKDF2-HMAC-SHA-256 key. It
uses 600,000 iterations, a fresh 128-bit salt and a fresh 96-bit IV per vault.
The unlocked key is non-extractable and remains in worker memory for at most
two minutes. Worker restart discards it. Password strength and the security of
the browser, device and extension build remain trust assumptions.

[Migration status](MIGRATION_STATUS.md) · [OWASP work factors](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html)

## Existing Diana payment proof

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
