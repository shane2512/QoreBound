import { encodeAbiParameters, keccak256, parseAbiParameters, stringToHex } from "viem";
import type { IntentFields } from "./intent.js";
import type { Hex, PolicyFields } from "./policy.js";
import { REJECTION_CODES, type RejectionCode } from "./rejection-codes.js";

const POLICY_DOMAIN = keccak256(stringToHex("bound-v1|policy"));
const INTENT_DOMAIN = keccak256(stringToHex("bound-v1|intent"));
const RECEIPT_DOMAIN = keccak256(stringToHex("bound-v1|onchain-receipt"));
const POLICY_ID_ENCODING = parseAbiParameters("address owner, bytes32 salt");
const POLICY_ENCODING = parseAbiParameters(
  "bytes32 domain, bytes32 policyId, uint256 version, address owner, address agent, address recipient, address asset, address target, uint256 maxAmount, uint256 budget, uint256 startTime, uint256 expiry, uint256 executionLimit, uint256 authMode, bytes32 requestCommitment",
);
const INTENT_ENCODING = parseAbiParameters(
  "bytes32 domain, address kernel, uint256 version, bytes32 cosmosChainHash, uint256 evmChainId, bytes32 policyId, bytes32 policyHash, bytes32 requestCommitment, address agent, address recipient, address asset, address target, uint256 amount, bytes32 nonce, uint256 validAfter, uint256 validUntil, bytes32 toolDigest",
);
const RECEIPT_ENCODING = parseAbiParameters(
  "bytes32 domain, uint256 evmChainId, address kernel, uint256 sequence, bytes32 policyId, bytes32 policyHash, bytes32 requestCommitment, bytes32 intentHash, bytes32 nonce, address agent, uint8 reasonCode, uint256 blockNumber, uint256 timestamp",
);

function uint(value: number): bigint {
  if (!Number.isSafeInteger(value) || value < 0)
    throw new Error("Expected a safe unsigned integer");
  return BigInt(value);
}

function baseUnits(value: string): bigint {
  if (!/^(0|[1-9][0-9]*)$/.test(value)) throw new Error("Expected an unsigned decimal string");
  return BigInt(value);
}

export function derivePolicyId(owner: Hex, salt: Hex): Hex {
  return keccak256(encodeAbiParameters(POLICY_ID_ENCODING, [owner, salt]));
}

/** Matches BoundPolicyKernel.hashPolicy. */
export function policyHash(policy: PolicyFields): Hex {
  if (policy.authMode !== "pq-required") throw new Error("Unsupported policy authentication mode");
  const budget = policy.budget === null ? 0n : baseUnits(policy.budget);
  if (policy.budget !== null && budget === 0n) throw new Error("Use null for an unbounded budget");
  return keccak256(
    encodeAbiParameters(POLICY_ENCODING, [
      POLICY_DOMAIN,
      policy.policyId,
      uint(policy.version),
      policy.owner,
      policy.agentIdentity,
      policy.recipient,
      policy.asset,
      policy.target,
      baseUnits(policy.maxAmount),
      budget,
      uint(policy.startTime),
      uint(policy.expiry),
      uint(policy.executionLimit),
      1n,
      policy.requestCommitment,
    ]),
  );
}

/** Matches BoundPolicyKernel.hashIntent. The signature covers the digest's raw bytes. */
export function intentHash(intent: IntentFields): Hex {
  return keccak256(
    encodeAbiParameters(INTENT_ENCODING, [
      INTENT_DOMAIN,
      intent.kernelAddress,
      uint(intent.version),
      keccak256(stringToHex(intent.chainId)),
      uint(intent.evmChainId),
      intent.policyId,
      intent.policyHash,
      intent.requestCommitment,
      intent.agentAddress,
      intent.recipient,
      intent.asset,
      intent.target,
      baseUnits(intent.amount),
      intent.nonce,
      uint(intent.validAfter),
      uint(intent.validUntil),
      intent.toolDigest,
    ]),
  );
}

export interface OnchainReceiptFields {
  evmChainId: number;
  kernelAddress: Hex;
  sequence: bigint;
  policyId: Hex;
  policyHash: Hex;
  requestCommitment: Hex;
  intentHash: Hex;
  nonce: Hex;
  agentIdentity: Hex;
  reasonCode: RejectionCode | null;
  blockNumber: bigint;
  timestamp: bigint;
}

/** Matches ReceiptRegistry.anchor. Evidence must also bind the anchor log to its confirmed transaction. */
export function onchainReceiptHash(receipt: OnchainReceiptFields): Hex {
  const reason = receipt.reasonCode === null ? 0 : REJECTION_CODES.indexOf(receipt.reasonCode) + 1;
  if (reason === 0 && receipt.reasonCode !== null) throw new Error("Unknown receipt reason code");
  return keccak256(
    encodeAbiParameters(RECEIPT_ENCODING, [
      RECEIPT_DOMAIN,
      uint(receipt.evmChainId),
      receipt.kernelAddress,
      receipt.sequence,
      receipt.policyId,
      receipt.policyHash,
      receipt.requestCommitment,
      receipt.intentHash,
      receipt.nonce,
      receipt.agentIdentity,
      reason,
      receipt.blockNumber,
      receipt.timestamp,
    ]),
  );
}
