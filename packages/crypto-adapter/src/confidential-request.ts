import { concat, hexToBytes, toHex } from "viem";
import { openPurchasePayload, sealPurchasePayload, type RequestBinding } from "./envelope.js";
import { requestCommitment } from "../../policy-types/src/index.js";
import { COMMITMENT_SALT_BYTES, parseSealedRequest, type SealedRequest } from "./request-wire.js";

type RecipientCard = Parameters<typeof sealPurchasePayload>[2];
type RecipientKeys = Parameters<typeof openPurchasePayload>[2];

/** Run in the sender's browser. Plaintext stays inside the sealing call. */
export async function createConfidentialRequest(
  plaintext: Uint8Array,
  binding: RequestBinding,
  card: RecipientCard,
): Promise<SealedRequest> {
  const envelope = await sealPurchasePayload(plaintext, binding, card);
  const salt = globalThis.crypto.getRandomValues(new Uint8Array(COMMITMENT_SALT_BYTES));
  const sealed = {
    ciphertext: toHex(concat([salt, envelope])),
    commitment: requestCommitment(envelope, salt),
  };
  if (!parseSealedRequest(sealed))
    throw new Error("Encrypted request exceeds the submission limit");
  return sealed;
}

/** Run in the recipient's approved client. Binding and keys are supplied locally. */
export function openConfidentialRequest(
  value: unknown,
  binding: RequestBinding,
  keys: RecipientKeys,
): Uint8Array {
  const sealed = parseSealedRequest(value);
  if (!sealed) throw new Error("Invalid ciphertext commitment");
  const envelope = hexToBytes(sealed.ciphertext).subarray(COMMITMENT_SALT_BYTES);
  return openPurchasePayload(envelope, binding, keys);
}
