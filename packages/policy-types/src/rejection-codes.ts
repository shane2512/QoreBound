/**
 * Rejection reason codes, exactly as specified in docs/spec/ONCHAIN_SPEC.md.
 * Stable, machine-readable, and shared by the policy kernel, the agent runtime,
 * the receipts and the verifier. Never invent a code at a call site: every
 * rejection must use one of these.
 */
export const REJECTION_CODES = [
  "INVALID_SIGNATURE",
  "POLICY_NOT_FOUND",
  "POLICY_EXPIRED",
  "INTENT_EXPIRED",
  "NONCE_ALREADY_USED",
  "RECIPIENT_NOT_ALLOWED",
  "ASSET_NOT_ALLOWED",
  "AMOUNT_LIMIT_EXCEEDED",
  "TARGET_NOT_ALLOWED",
  "REQUEST_COMMITMENT_MISMATCH",
  "CLASSICAL_ONLY_AUTHORIZATION",
] as const;

export type RejectionCode = (typeof REJECTION_CODES)[number];

/**
 * True when `x` is one of the stable rejection codes.
 * Used by the verifier to distinguish expected rejections from unknown states.
 */
export function isRejectionCode(x: unknown): x is RejectionCode {
  return typeof x === "string" && (REJECTION_CODES as readonly string[]).includes(x);
}

/**
 * Outcome of an intent evaluated by the policy kernel.
 * `EXECUTED` and `REJECTED` both produce a receipt; nothing else does.
 */
export type IntentOutcome = "EXECUTED" | "REJECTED";

/**
 * The required authentication mode. The only supported value is pq-required:
 * a classical signature alone can never authorize a protected payment
 * (fail closed, per docs/spec/CRYPTO_POLICY.md §8).
 */
export const AUTH_MODES = ["pq-required"] as const;
export type AuthMode = (typeof AUTH_MODES)[number];
