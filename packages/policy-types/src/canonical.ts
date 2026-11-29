import { shake256 } from "@noble/hashes/sha3.js";
import type { IntentFields } from "./intent.js";
import type { PolicyFields } from "./policy.js";
import type { ReceiptFields } from "./receipt.js";
import type { Hex } from "./policy.js";

/**
 * Canonical serialization and domain-separated hashing for every Bound
 * commitment (docs/spec/CRYPTO_POLICY.md §4–§6).
 *
 * Rules:
 * - Object keys are sorted lexicographically at every depth; arrays keep order.
 * - No whitespace; UTF-8 bytes; integers stay integers, decimals are strings.
 * - Hash = SHAKE-256(FIPS 202) over `bound-v1|<label>|<canonical bytes>`,
 *   truncated to 32 bytes. The label domain-separates commitments so a hash
 *   of a policy can never pass as a hash of an intent.
 * The hash function is QoreChain's own FIPS-202 primitive family (@noble/hashes,
 * the same backend @qorechain/pqc uses) — no custom primitive is introduced.
 */

/** Domain-separation prefix shared by every Bound hash. */
export const HASH_DOMAIN = "bound-v1";
/** Current canonical-serialization version labels. */
export const POLICY_HASH_LABEL = "policy";
export const INTENT_HASH_LABEL = "intent";
export const RECEIPT_HASH_LABEL = "receipt";
export const REQUEST_COMMITMENT_LABEL = "request-commitment";
export const ENVELOPE_AAD_LABEL = "envelope-aad";

type JsonValue = string | number | boolean | null | JsonValue[] | { [k: string]: JsonValue };

/**
 * Deterministic JSON: object keys sorted, no whitespace. Anything that cannot
 * round-trip (undefined, functions, NaN) throws instead of serializing loosely.
 */
export function canonicalJson(value: JsonValue): string {
  if (value === null || typeof value === "string" || typeof value === "boolean") {
    return JSON.stringify(value);
  }
  if (typeof value === "number") {
    if (!Number.isSafeInteger(value)) {
      throw new Error(`canonicalJson: non-safe-integer number ${String(value)}`);
    }
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((v) => canonicalJson(v)).join(",")}]`;
  }
  const keys = Object.keys(value).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalJson(value[k] as JsonValue)}`).join(",")}}`;
}

/** UTF-8 bytes of the canonical serialization. */
export function canonicalBytes(value: JsonValue): Uint8Array {
  return new TextEncoder().encode(canonicalJson(value));
}

function toHex(b: Uint8Array): Hex {
  return `0x${Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("")}` as Hex;
}

/** Domain-separated SHAKE-256 hash of arbitrary bytes. */
export function boundHashBytes(label: string, bytes: Uint8Array): Hex {
  const prefix = new TextEncoder().encode(`${HASH_DOMAIN}|${label}|`);
  const merged = new Uint8Array(prefix.length + bytes.length);
  merged.set(prefix, 0);
  merged.set(bytes, prefix.length);
  return toHex(shake256(merged, { dkLen: 32 }));
}

/** Domain-separated SHAKE-256 hash of a canonical JSON structure. */
export function boundHash(label: string, value: JsonValue): Hex {
  return boundHashBytes(label, canonicalBytes(value));
}

/** The policy hash: commits to every authority-relevant policy field. */
export function policyHash(policy: PolicyFields): Hex {
  return boundHash(POLICY_HASH_LABEL, policy as unknown as JsonValue);
}

/** The intent hash: the canonical commitment the agent signs and the kernel checks. */
export function intentHash(intent: IntentFields): Hex {
  return boundHash(INTENT_HASH_LABEL, intent as unknown as JsonValue);
}

/** The receipt hash: anchored on-chain by the ReceiptRegistry. */
export function receiptHash(receipt: ReceiptFields): Hex {
  return boundHash(RECEIPT_HASH_LABEL, receipt as unknown as JsonValue);
}

/**
 * Ciphertext commitment: reproducible commitment to an encrypted envelope.
 * Two independent parties encrypting nothing — the same ciphertext bytes and
 * salt always produce the same commitment (that is the point: the verifier
 * can recompute it from published artifacts without any plaintext).
 */
export function requestCommitment(ciphertext: Uint8Array, salt: Uint8Array): Hex {
  const merged = new Uint8Array(salt.length + ciphertext.length);
  merged.set(salt, 0);
  merged.set(ciphertext, salt.length);
  return boundHashBytes(REQUEST_COMMITMENT_LABEL, merged);
}

/**
 * The exact AAD bytes bound into a QoreSeal envelope for a policy-scoped
 * request (docs/spec/CRYPTO_POLICY.md §3). Changing any field invalidates
 * decryption, because the recipient must pass identical AAD to `open()`.
 */
export interface EnvelopeAadFields {
  cosmosChainId: string;
  evmChainId: number;
  recipient: Hex;
  policyId: Hex;
  requestNonce: string;
  expiry: number;
  algorithmIdentifier: string;
}

/** Canonical AAD bytes for an encrypted request envelope. */
export function envelopeAad(fields: EnvelopeAadFields): Uint8Array {
  return canonicalBytes({ ...fields, aadLabel: ENVELOPE_AAD_LABEL } as unknown as JsonValue);
}
