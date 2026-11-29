import {
  ML_DSA_87_SECRET_KEY_LENGTH,
  ML_DSA_87_SIGNATURE_LENGTH,
  pqcSign,
  pqcVerify,
} from "@qorechain/sdk";
import { getAddress, hexToBytes, isHex, toHex, type Hex } from "viem";
import { SUPPORTED_COSMOS_CHAIN_ID, SUPPORTED_EVM_CHAIN_ID } from "../../config/src/index.js";
import { intentHash, type IntentFields } from "../../policy-types/src/index.js";

export * from "./envelope.js";

export class IntentAuthorizationError extends Error {
  constructor(readonly code: "UNSUPPORTED_DOMAIN" | "SIGNER_MISMATCH" | "PQC_UNAVAILABLE") {
    super(code);
    this.name = "IntentAuthorizationError";
  }
}

function intentMessage(intent: IntentFields): Uint8Array {
  if (
    intent.version !== 1 ||
    intent.chainId !== SUPPORTED_COSMOS_CHAIN_ID ||
    intent.evmChainId !== SUPPORTED_EVM_CHAIN_ID
  ) {
    throw new IntentAuthorizationError("UNSUPPORTED_DOMAIN");
  }
  return hexToBytes(intentHash(intent));
}

export function signIntent(
  intent: IntentFields,
  signer: { address: Hex; secretKey?: Uint8Array },
): Hex {
  const message = intentMessage(intent);
  if (getAddress(signer.address) !== getAddress(intent.agentAddress)) {
    throw new IntentAuthorizationError("SIGNER_MISMATCH");
  }
  if (signer.secretKey?.length !== ML_DSA_87_SECRET_KEY_LENGTH) {
    throw new IntentAuthorizationError("PQC_UNAVAILABLE");
  }
  try {
    return toHex(pqcSign(signer.secretKey, message, { hedged: true }));
  } catch {
    throw new IntentAuthorizationError("PQC_UNAVAILABLE");
  }
}

/** Checks the signature against a supplied key. Chain registration is checked by the kernel. */
export function verifyIntentSignature(
  intent: IntentFields,
  signature: Hex,
  publicKey: Uint8Array,
): boolean {
  if (!isHex(signature) || signature.length !== 2 + 2 * ML_DSA_87_SIGNATURE_LENGTH) return false;
  try {
    return pqcVerify(publicKey, intentMessage(intent), hexToBytes(signature));
  } catch {
    return false;
  }
}
