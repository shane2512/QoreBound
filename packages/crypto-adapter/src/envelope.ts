import { open, parseEnvelope, type RecipientCard, type SealKeyPair } from "@qorechain/qoreseal";
import { sealToAddresses } from "@qorechain/qoreseal/network";
import { getAddress, isHex, type Hex } from "viem";
import {
  SUPPORTED_COSMOS_CHAIN_ID,
  SUPPORTED_EVM_CHAIN_ID,
  TESTNET_ENDPOINTS,
} from "../../config/src/index.js";
import { envelopeAad } from "../../policy-types/src/index.js";

const PURPOSE = "bound-purchase-request-v1";

export interface RequestBinding {
  recipient: Hex;
  policyId: Hex;
  nonce: Hex;
  expiry: number;
}

export class RequestEncryptionError extends Error {
  constructor(readonly code: "INVALID_BINDING" | "ENCRYPTION_UNAVAILABLE" | "DECRYPTION_FAILED") {
    super(code);
    this.name = "RequestEncryptionError";
  }
}

export function normalizeRequestBinding(binding: RequestBinding): RequestBinding {
  try {
    if (
      !isHex(binding.policyId) ||
      binding.policyId.length !== 66 ||
      !isHex(binding.nonce) ||
      binding.nonce.length !== 66 ||
      !Number.isSafeInteger(binding.expiry) ||
      binding.expiry <= 0
    ) {
      throw new Error("Invalid binding");
    }
    return {
      recipient: getAddress(binding.recipient),
      policyId: binding.policyId.toLowerCase() as Hex,
      nonce: binding.nonce.toLowerCase() as Hex,
      expiry: binding.expiry,
    };
  } catch {
    throw new RequestEncryptionError("INVALID_BINDING");
  }
}

function aad(binding: RequestBinding) {
  return envelopeAad({
    cosmosChainId: SUPPORTED_COSMOS_CHAIN_ID,
    evmChainId: SUPPORTED_EVM_CHAIN_ID,
    recipient: binding.recipient,
    policyId: binding.policyId,
    requestNonce: binding.nonce,
    expiry: binding.expiry,
    algorithmIdentifier: "ML-KEM-1024+X25519",
  });
}

/** Intended for the sender's client. Only public key lookups reach Diana. */
export async function sealPurchasePayload(
  plaintext: Uint8Array,
  binding: RequestBinding,
  card: RecipientCard,
): Promise<Uint8Array> {
  const normalized = normalizeRequestBinding(binding);
  try {
    return await sealToAddresses({
      rest: TESTNET_ENDPOINTS.rest,
      chainId: SUPPORTED_COSMOS_CHAIN_ID,
      purpose: PURPOSE,
      mode: "hybrid",
      recipients: [{ address: normalized.recipient, card }],
      plaintext,
      aad: aad(normalized),
    });
  } catch {
    throw new RequestEncryptionError("ENCRYPTION_UNAVAILABLE");
  }
}

/** Structural check that needs no private key. */
export function isPurchaseEnvelope(envelope: Uint8Array): boolean {
  try {
    const header = parseEnvelope(envelope);
    return header.mode === "hybrid" && header.entries.length === 1;
  } catch {
    return false;
  }
}

/** Intended for the authorized recipient's client. No network or key lookup. */
export function openPurchasePayload(
  envelope: Uint8Array,
  binding: RequestBinding,
  keys: SealKeyPair,
): Uint8Array {
  const normalized = normalizeRequestBinding(binding);
  try {
    if (!isPurchaseEnvelope(envelope)) throw new Error("Expected one QoreSeal hybrid recipient");
    return open({
      chainId: SUPPORTED_COSMOS_CHAIN_ID,
      purpose: PURPOSE,
      envelope,
      keys,
      aad: aad(normalized),
    });
  } catch {
    throw new RequestEncryptionError("DECRYPTION_FAILED");
  }
}
