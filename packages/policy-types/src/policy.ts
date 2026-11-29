import type { AuthMode } from "./rejection-codes.js";

/** `0x`-prefixed hex string (addresses, hashes, serialized bytes). */
export type Hex = `0x${string}`;

/**
 * The authority-relevant fields of a Bound payment policy (docs/spec/CRYPTO_POLICY.md §5).
 * Every field below is committed to by the policy hash; the on-chain policy
 * kernel recomputes or validates it and never trusts a frontend summary.
 * Amounts and budget are integers in the asset's base unit, carried as
 * decimal strings so they survive JSON without precision loss.
 */
export interface PolicyFields {
  /** Unique policy identifier (32-byte hex). */
  policyId: Hex;
  /** Policy schema version (canonical serialization bumps this on change). */
  version: number;
  /** Owner address: the only account that may create or revoke the policy. */
  owner: Hex;
  /** Agent identity: the address whose registered ML-DSA-87 key authorizes intents. */
  agentIdentity: Hex;
  /** Allowed recipient: the only transfer target the policy permits. */
  recipient: Hex;
  /** Allowed ERC-20 asset. */
  asset: Hex;
  /** Allowed execution target. Phase 3 requires it to be the asset address. */
  target: Hex;
  /** Maximum per-transaction amount, base units, decimal string. */
  maxAmount: string;
  /** Optional total budget for the policy lifetime, base units; null = unbounded. */
  budget: string | null;
  /** Unix seconds: intents before this are not acceptable. */
  startTime: number;
  /** Unix seconds: intents after this are rejected (POLICY_EXPIRED). */
  expiry: number;
  /** Maximum number of executions; the kernel enforces the counter on-chain. */
  executionLimit: number;
  /** Required authentication mode. Only `pq-required` exists. */
  authMode: AuthMode;
  /** Owner-approved ciphertext commitment for this policy. */
  requestCommitment: Hex;
}
