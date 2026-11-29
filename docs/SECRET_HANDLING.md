# Secret-handling policy (Phase 0, binding for all later phases)

1. **Testnet only.** Every key in this project is a Diana-testnet key. A key that has
   ever touched mainnet funds must never be used here, and no key generated here may
   ever be funded on mainnet.
2. **Nothing secret in Git.** Mnemonics, raw private keys, QRC1 recovery codes, ML-DSA
   secret keys and agent link keys live only in `.env` (git-ignored) or `.keys/`
   (git-ignored). `.env.example` contains placeholders only.
3. **Never logged.** Runtime code must never print or log mnemonic words, private keys,
   seed material, decrypted invoice plaintext or full secret key bytes. Key-derived
   _public_ identifiers (addresses, pubkey hex prefixes) may be logged.
4. **Fresh account for the attack drill.** The Phase 8 classical-key-compromise drill
   uses a dedicated disposable account funded only for the drill; its classical key is
   deliberately exposed to the attacker role and then retired.
5. **Plaintext boundary.** Invoice/purchase-request plaintext exists only in the browser
   session (encrypt side) and inside the approved decryption boundary (agent side).
   The server/backend, receipts, on-chain events and logs store commitments and
   ciphertext references only.
6. **Fail closed.** If a post-quantum primitive (ML-DSA key, ML-KEM key, window) is
   unavailable, the operation aborts with a typed error. No classical-only fallback for
   protected payments, ever.
7. **Incidents.** If a secret is ever committed by accident: rotate/regenerate the
   account immediately, purge from history, and record the incident in BLOCKERS.md.
