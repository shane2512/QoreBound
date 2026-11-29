import { concat, hexToBytes, toHex } from "viem";
import {
  openPurchasePayload,
  sealPurchasePayload,
  type RequestBinding,
} from "../../packages/crypto-adapter/src/envelope.js";
import { requestCommitment } from "../../packages/policy-types/src/index.js";
import {
  COMMITMENT_SALT_BYTES,
  parseSealedRequest,
  REQUESTS_PATH,
  type SealedRequest,
} from "./request-wire.js";

type RecipientCard = Parameters<typeof sealPurchasePayload>[2];
type RecipientKeys = Parameters<typeof openPurchasePayload>[2];

export async function readConfidentialRequest(commitment: `0x${string}`): Promise<SealedRequest> {
  if (!/^0x[0-9a-f]{64}$/.test(commitment)) throw new Error("Invalid request commitment");
  const response = await fetch(`${REQUESTS_PATH}/${commitment}`);
  if (!response.ok) throw new Error("Encrypted request unavailable");
  const sealed = parseSealedRequest(await response.json());
  if (!sealed || sealed.commitment !== commitment) throw new Error("Invalid response commitment");
  return sealed;
}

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

export async function submitConfidentialRequest(
  plaintext: Uint8Array,
  binding: RequestBinding,
  card: RecipientCard,
): Promise<SealedRequest> {
  const sealed = await createConfidentialRequest(plaintext, binding, card);
  const response = await fetch(REQUESTS_PATH, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(sealed),
  });
  if (!response.ok) throw new Error("The encrypted request could not be stored");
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
