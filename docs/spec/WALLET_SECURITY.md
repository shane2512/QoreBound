# QoreBound Wallet Security Specification

## Security position

QoreBound is an experimental hackathon wallet. It must use the official QoreChain cryptography and signing specifications, but it must not claim to be audited or production-ready.

## Key custody

The vault is local and non-custodial from the application’s perspective. A server must never receive or store:

- recovery phrase,
- classical private key,
- ML-DSA private key,
- decrypted vault key,
- wallet password.

The vault must be encrypted at rest using a password-derived key and a documented authenticated-encryption construction supported by the platform. Do not invent a KDF or encryption scheme.

## Lock behavior

- Lock on explicit user action.
- Lock after inactivity.
- Lock when the browser extension is suspended where practical.
- Clear decrypted key material from active state after signing where practical.
- Require explicit unlock before every signing session.
- Show the origin and transaction summary before unlocking for a dApp request.

## Recovery

The prototype may support a clearly labeled testnet recovery flow. Recovery material must be shown once, never logged, and never sent to a server. If a complete secure recovery flow cannot be implemented, say so plainly and disable the misleading UI.

## Transaction firewall rules

Block or escalate:

- wrong chain,
- unknown or changed recipient,
- amount above capability or user limit,
- unknown contract target,
- unlimited token approval,
- authority transfer,
- unsupported message type,
- expired capability,
- replayed request,
- missing post-quantum authorization,
- suspicious fee or value mismatch.

## Agent security

Agents receive scoped capabilities, not keys. The wallet must check the request independently of the agent’s explanation. Prompt text cannot change a capability. A model cannot call arbitrary wallet methods.

## Browser security

- Use Manifest V3.
- Use least-privilege permissions.
- Avoid remote code and analytics SDKs.
- Validate all messages between extension contexts.
- Include origin in every request.
- Use nonces for request/response correlation.
- Reject unexpected sender IDs.
- Never trust content-script input.
- Keep the in-page provider minimal.

## Post-quantum claims

Use precise language:

- “Uses QoreChain’s ML-DSA-87 hybrid signing flow” when verified by an actual test.
- “Uses QoreChain’s ML-KEM-1024 flow” when the official encryption path is actually integrated.
- “The attack test shows that this classical-only request is rejected” for a specific demonstrated scenario.

Do not say:

- unhackable,
- quantum-proof,
- perfectly secure,
- audited,
- safe against every quantum attack.

## Security evidence

The repository must include:

- threat model,
- dependency and permission list,
- key lifecycle description,
- attack tests,
- real testnet transaction evidence,
- known limitations,
- migration status.
