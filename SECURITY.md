# Bound security

## QoreBound extension foundation

Storage is the extension's only Chrome API permission. The background
worker restricts local storage to trusted extension contexts and accepts vault
and native wallet requests only from its own popup. The Diana REST and EVM
RPC hosts are used for chain reads and broadcasting. The versioned vault encrypts
with Web Crypto AES-256-GCM and a password-derived PBKDF2-HMAC-SHA-256 key. It
uses 600,000 iterations, a fresh 128-bit salt and a fresh 96-bit IV per vault.
The unlocked key is non-extractable and remains in worker memory for at most
two minutes. Worker restart discards it. Password strength and the security of
the browser, device and extension build remain trust assumptions.

The loopback demo bridge accepts address and unsigned proposal requests from the exact
`http://127.0.0.1:4173/demo-dapp` top-level page. It checks Chrome's sender
metadata. Approval or revocation occurs in the trusted popup. The public
address is disclosed only while unlocked. A one-use capability is issued
from the unlocked wallet for the connected site and account. The worker
validates the unsigned native send before opening the payment review window,
including while the wallet is locked. The window's request ID binds its
review and approval messages to that proposal. The unlocked wallet must
match the capability owner and an explicit approval consumes the capability
immediately before signing through the checked Diana hybrid path.

The EVM relay is available only in the toolbar wallet. It decodes an exact
`submit` call, checks Diana and the deployed kernel and test-token bytecode,
simulates the proposal, and checks the lifetime budget and allowance.
Explicit consent authorizes one kernel-only EVM transaction for up to
200 blocks, with zero EVM value and a bounded fee. The EVM transaction is
secp256k1-signed. The native window and agent intent supply separate PQ
authorization checks. The wallet verifies the kernel receipt from live chain data.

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
