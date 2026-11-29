import type { Hex } from "./policy.js";

/**
 * The structured proposal an agent produces (docs/spec/CRYPTO_POLICY.md §4).
 * The signed message is domain-separated so an intent cannot be replayed on
 * another network or contract. The agent builds this; the on-chain policy
 * kernel is the only authority that accepts or rejects it.
 */
export interface IntentFields {
  /** Address of the kernel that may execute this intent. */
  kernelAddress: Hex;
  /** Intent schema version. */
  version: number;
  /** Cosmos chain id, e.g. `qorechain-diana`. Bound into the signed message. */
  chainId: string;
  /** EVM chain id (9800 on Diana). Bound into the signed message. */
  evmChainId: number;
  /** The policy the intent claims to act under. */
  policyId: Hex;
  /** Hash of the canonical policy the agent read (kernel compares against stored). */
  policyHash: Hex;
  /** Commitment to the encrypted purchase request (ciphertext commitment). */
  requestCommitment: Hex;
  /** The agent's address; its registered ML-DSA-87 key must sign the intent. */
  agentAddress: Hex;
  /** Transfer recipient (must equal the policy's). */
  recipient: Hex;
  /** Asset address (must equal the policy's). */
  asset: Hex;
  /** Execution target (must equal the policy's target). */
  target: Hex;
  /** Amount, base units, decimal string. */
  amount: string;
  /** Unique 32-byte intent nonce (used once; kernel tracks usage). */
  nonce: Hex;
  /** Unix seconds: intent not valid before. */
  validAfter: number;
  /** Unix seconds: intent not valid after (INTENT_EXPIRED). */
  validUntil: number;
  /** Hash of the agent tool invocation that produced the proposal (audit trail). */
  toolDigest: Hex;
}
