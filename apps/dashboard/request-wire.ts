import { hexToBytes, type Hex } from "viem";
import { requestCommitment } from "../../packages/policy-types/src/index.js";
import { isPurchaseEnvelope } from "../../packages/crypto-adapter/src/envelope.js";

export const REQUESTS_PATH = "/api/requests";
export const COMMITMENT_SALT_BYTES = 32;
const MAX_CIPHERTEXT_BYTES = 64 * 1024;
export const MAX_REQUEST_BODY_BYTES = MAX_CIPHERTEXT_BYTES * 2 + 128;

export interface SealedRequest {
  /** Hex encoding of the public 32-byte salt followed by the QoreSeal envelope. */
  ciphertext: Hex;
  commitment: Hex;
}

export function parseSealedRequest(value: unknown): SealedRequest | undefined {
  if (
    typeof value !== "object" ||
    value === null ||
    Object.keys(value).length !== 2 ||
    !("ciphertext" in value) ||
    !("commitment" in value) ||
    typeof value.ciphertext !== "string" ||
    typeof value.commitment !== "string" ||
    value.ciphertext.length <= 2 + 2 * COMMITMENT_SALT_BYTES ||
    value.ciphertext.length > 2 + 2 * MAX_CIPHERTEXT_BYTES ||
    !/^0x(?:[0-9a-f]{2})+$/.test(value.ciphertext) ||
    !/^0x[0-9a-f]{64}$/.test(value.commitment)
  )
    return undefined;

  const ciphertext = value.ciphertext as Hex;
  const bytes = hexToBytes(ciphertext);
  const envelope = bytes.subarray(COMMITMENT_SALT_BYTES);
  if (!isPurchaseEnvelope(envelope)) return undefined;
  const computed = requestCommitment(envelope, bytes.subarray(0, COMMITMENT_SALT_BYTES));
  if (computed !== value.commitment) return undefined;
  return { ciphertext, commitment: computed };
}
