# Bound architecture

The request client seals the purchase request for the agent-side recipient
using the registered QoreSeal key. The request API stores the sealed envelope
and its commitment. The recipient opens it locally, builds a structured intent,
and submits only through the configured Diana kernel. The kernel checks the
intent and anchors the outcome. The verifier retrieves the transaction, block
and registry commitment through public Diana RPC. The dashboard displays the
recorded payment and can invoke the read-only verifier.

## Phase 3 kernel decisions

1. **Hash parity.** Solidity and TypeScript use Keccak-256 over standard ABI encoding for policy, intent and on-chain receipt commitments. Each encoding starts with a distinct versioned domain tag. The intent also binds the kernel address, EVM chain ID and hash of the Cosmos chain ID. ML-DSA signs the raw 32-byte intent digest. SHAKE-256 remains the off-chain ciphertext commitment and JSON receipt export hash. The exported receipt adds the transaction hash, which the EVM cannot access during execution. The independent verifier must bind both through the registry event in the confirmed transaction receipt.
2. **Recorded rejection.** A well-formed intent that fails an authorization or policy check returns its stable code and anchors a rejected receipt without consuming the nonce. Zero policy IDs and malformed calldata revert. Transfer or anchoring failures revert atomically because the rejection vocabulary has no settlement error. Receipt IDs include a monotonic sequence so repeated attempts each have evidence. Only the deploying kernel can write its registry.
3. **Funds.** The owner retains custody and grants an ERC-20 allowance to the kernel. The kernel accepts only a positive transfer that passes the policy and ML-DSA checks. It writes nonce and spending state before calling the token under a reentrancy guard. A failed transfer rolls back those writes.
4. **Execution target.** The intent binds the target and the policy pins the target to its permitted ERC-20 contract. The only executable call is `transferFrom(owner, recipient, amount)`. The owner binds one nonzero ciphertext commitment to each policy. The policy ID is derived from the owner and a salt so the client can encrypt against it before registering the policy, and another account cannot reserve the ID by copying the registration.
5. **Asset.** Phase 3 supports ERC-20 only. The proof uses official Diana fUSD if the owner has at least one spendable token according to `balanceOf`. Otherwise it deploys `BOUNDTEST`, a fixed-supply ERC-20 with no monetary value. The proof reports the actual asset and contract address.

The Solidity enum reserves zero for success and assigns values 1–11 in the exact TypeScript `REJECTION_CODES` order. An altered policy hash, wrong signing domain or wrong signer maps to `INVALID_SIGNATURE`. A missing, revoked or unproven ML-DSA key and an absent or classical-only signature map to `CLASSICAL_ONLY_AUTHORIZATION`. Empty precompile responses and failed precompile calls fail closed as infrastructure errors. A confirmed EVM transaction can contain either outcome. Read the kernel and registry events to determine it.

Owners must select a token they trust to honor ordinary ERC-20 transfers. The kernel enforces the recipient and the amount passed to `transferFrom` and requires a true return value. The asset model assumes exact transfer amounts and stable balances.
