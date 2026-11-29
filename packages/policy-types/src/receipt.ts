import type { Hex } from "./policy.js";
import type { IntentOutcome, RejectionCode } from "./rejection-codes.js";

/**
 * A receipt for every evaluated intent, successful or rejected
 * (docs/spec/CRYPTO_POLICY.md §6). Never contains document plaintext.
 * The verifier binds this exported receipt to the on-chain receipt anchor.
 */
export interface ReceiptFields {
  /** Receipt schema version. */
  receiptVersion: number;
  /** Policy the receipt refers to. */
  policyId: Hex;
  /** Canonical policy hash at evaluation time. */
  policyHash: Hex;
  /** Commitment to the encrypted request. */
  requestCommitment: Hex;
  /** Hash of the canonical intent that was evaluated. */
  intentHash: Hex;
  /** QoreChain transaction that carried the evaluation (execution or rejection). */
  txHash: string;
  outcome: IntentOutcome;
  /** Stable rejection code when `outcome === "REJECTED"`; null when executed. */
  reasonCode: RejectionCode | null;
  /** The intent nonce this receipt closes. */
  nonce: Hex;
  /** Block reference of the anchoring transaction. */
  blockRef: { height: number; timestamp: number };
  /** Agent identity recorded at evaluation time. */
  agentIdentity: Hex;
  /** Version of the verifier that produced/validated the receipt. */
  verifierVersion: string;
}

/** Verifier verdicts (docs/spec/ONCHAIN_SPEC.md — independent verifier). */
export type VerifierStatus = "VALID" | "INVALID" | "INCOMPLETE_EVIDENCE";
