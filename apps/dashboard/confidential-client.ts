import { createConfidentialRequest } from "../../packages/crypto-adapter/src/confidential-request.js";
import { parseSealedRequest, REQUESTS_PATH, type SealedRequest } from "./request-wire.js";

export {
  createConfidentialRequest,
  openConfidentialRequest,
} from "../../packages/crypto-adapter/src/confidential-request.js";

export async function readConfidentialRequest(commitment: `0x${string}`): Promise<SealedRequest> {
  if (!/^0x[0-9a-f]{64}$/.test(commitment)) throw new Error("Invalid request commitment");
  const response = await fetch(`${REQUESTS_PATH}/${commitment}`);
  if (!response.ok) throw new Error("Encrypted request unavailable");
  const sealed = parseSealedRequest(await response.json());
  if (!sealed || sealed.commitment !== commitment) throw new Error("Invalid response commitment");
  return sealed;
}

export async function submitConfidentialRequest(
  plaintext: Parameters<typeof createConfidentialRequest>[0],
  binding: Parameters<typeof createConfidentialRequest>[1],
  card: Parameters<typeof createConfidentialRequest>[2],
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
