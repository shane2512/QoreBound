import { ML_DSA_87_SIGNATURE_LENGTH } from "@qorechain/sdk";
import {
  decodeFunctionData,
  encodeAbiParameters,
  isAddressEqual,
  keccak256,
  numberToHex,
  parseEventLogs,
  stringToHex,
  type Address,
  type Hash,
  type PublicClient,
  type TransactionReceipt,
} from "viem";
import {
  SUPPORTED_COSMOS_CHAIN_ID,
  SUPPORTED_EVM_CHAIN_ID,
} from "../../packages/config/src/index.js";
import {
  canonicalJson,
  onchainReceiptHash,
  receiptHash,
  REJECTION_CODES,
  type ReceiptFields,
} from "../../packages/policy-types/src/index.js";
import { kernelAbi, registryAbi } from "../../packages/policy-types/src/kernel-abi.js";

const VERSION = "1";
const INTENT_DOMAIN = keccak256(stringToHex("bound-v1|intent"));
const DIANA_COSMOS_HASH = keccak256(stringToHex(SUPPORTED_COSMOS_CHAIN_ID));
const intentEncoding = [{ type: "bytes32" }, { type: "address" }, kernelAbi[1].inputs[0]] as const;

type Verified = {
  status: "VALID";
  receipt: ReceiptFields;
  receiptId: Hash;
  anchor: Hash;
  exportHash: Hash;
};
type Failure = { status: "INVALID" | "INCOMPLETE_EVIDENCE"; reason: string };
export type Verification = Verified | Failure;

export function serializeReceipt(receipt: ReceiptFields): string {
  return canonicalJson(receipt as unknown as Parameters<typeof canonicalJson>[0]);
}

type Evidence = {
  txHash: Hash;
  receipt: TransactionReceipt;
  input: Hash;
  kernel: Address;
  registry: Address;
  blockTimestamp: bigint;
};

function invalid(reason: string): Failure {
  return { status: "INVALID", reason };
}

function incomplete(reason: string): Failure {
  return { status: "INCOMPLETE_EVIDENCE", reason };
}

export function evaluateReceiptEvidence(evidence: Evidence): Verification {
  const { txHash, receipt, input, kernel, registry, blockTimestamp } = evidence;
  if (
    receipt.transactionHash !== txHash ||
    receipt.status !== "success" ||
    !receipt.to ||
    !isAddressEqual(receipt.to, kernel)
  )
    return invalid("The transaction did not successfully call the configured kernel");
  if (
    receipt.logs.some(
      (log) =>
        log.removed ||
        log.transactionHash !== txHash ||
        log.blockHash !== receipt.blockHash ||
        log.blockNumber !== receipt.blockNumber,
    )
  )
    return invalid("Transaction logs do not belong to the confirmed receipt");

  const anchors = parseEventLogs({
    abi: registryAbi,
    eventName: "ReceiptAnchored",
    logs: receipt.logs.filter(({ address }) => isAddressEqual(address, registry)),
  });
  const anchor = anchors[0]?.args;
  if (!anchor) return incomplete("The transaction receipt is missing the registry anchor");
  if (anchors.length !== 1)
    return invalid("The transaction contains more than one registry anchor");

  let submitted;
  try {
    submitted = decodeFunctionData({ abi: kernelAbi, data: input });
  } catch {
    return invalid("The transaction calldata could not be decoded");
  }
  if (submitted.functionName !== "submit")
    return invalid("The transaction did not submit an intent");
  const [intent, signature] = submitted.args;
  const digest = keccak256(encodeAbiParameters(intentEncoding, [INTENT_DOMAIN, kernel, intent]));
  const evaluation = anchor.evaluation;
  if (
    digest !== anchor.intentHash ||
    digest !== evaluation.intentHash ||
    intent.policyId !== anchor.policyId ||
    intent.policyId !== evaluation.policyId ||
    intent.requestCommitment !== evaluation.requestCommitment ||
    intent.nonce !== evaluation.nonce ||
    !isAddressEqual(intent.agentAddress, evaluation.agent) ||
    anchor.sequence <= 0n ||
    numberToHex(anchor.sequence, { size: 32 }) !== anchor.receiptId ||
    anchor.blockNumber !== receipt.blockNumber ||
    anchor.timestamp !== blockTimestamp
  )
    return invalid("The receipt fields do not match the submitted intent and confirmed block");

  const code = evaluation.reasonCode;
  const reasonCode = code === 0 ? null : REJECTION_CODES[code - 1];
  if (reasonCode === undefined) return invalid("Unknown kernel rejection code");
  const logs = receipt.logs.filter(({ address }) => isAddressEqual(address, kernel));
  const payments = parseEventLogs({ abi: kernelAbi, eventName: "PaymentExecuted", logs });
  const rejections = parseEventLogs({ abi: kernelAbi, eventName: "IntentRejected", logs });
  if (code === 0) {
    const payment = payments[0]?.args;
    if (!payment) return incomplete("The receipt is missing the payment event");
    if (
      payments.length !== 1 ||
      rejections.length !== 0 ||
      payment.policyId !== intent.policyId ||
      payment.intentHash !== digest ||
      !isAddressEqual(payment.recipient, intent.recipient) ||
      !isAddressEqual(payment.asset, intent.asset) ||
      payment.amount !== intent.amount ||
      intent.version !== 1n ||
      intent.evmChainId !== BigInt(SUPPORTED_EVM_CHAIN_ID) ||
      intent.cosmosChainHash !== DIANA_COSMOS_HASH ||
      blockTimestamp < intent.validAfter ||
      blockTimestamp > intent.validUntil ||
      evaluation.policyHash !== intent.policyHash ||
      signature.length !== 2 + 2 * ML_DSA_87_SIGNATURE_LENGTH
    )
      return invalid("The successful payment event does not match the signed intent");
  } else {
    const rejection = rejections[0]?.args;
    if (!rejection) return incomplete("The receipt is missing the kernel rejection event");
    if (
      rejections.length !== 1 ||
      payments.length !== 0 ||
      rejection.reason !== code ||
      rejection.intentHash !== digest ||
      rejection.policyId !== intent.policyId ||
      rejection.requestCommitment !== intent.requestCommitment
    )
      return invalid("The rejection event does not match the receipt anchor");
  }

  const computed = onchainReceiptHash({
    evmChainId: SUPPORTED_EVM_CHAIN_ID,
    kernelAddress: kernel,
    sequence: anchor.sequence,
    policyId: evaluation.policyId,
    policyHash: evaluation.policyHash,
    requestCommitment: evaluation.requestCommitment,
    intentHash: digest,
    nonce: evaluation.nonce,
    agentIdentity: evaluation.agent,
    reasonCode,
    blockNumber: receipt.blockNumber,
    timestamp: blockTimestamp,
  });
  if (computed !== anchor.receiptHash)
    return invalid("The receipt commitment does not match its anchor");
  const height = Number(receipt.blockNumber);
  const timestamp = Number(blockTimestamp);
  if (!Number.isSafeInteger(height) || !Number.isSafeInteger(timestamp))
    return invalid("Block reference is outside the receipt format range");
  const exported: ReceiptFields = {
    receiptVersion: 1,
    policyId: evaluation.policyId,
    policyHash: evaluation.policyHash,
    requestCommitment: evaluation.requestCommitment,
    intentHash: digest,
    txHash,
    outcome: code === 0 ? "EXECUTED" : "REJECTED",
    reasonCode,
    nonce: evaluation.nonce,
    blockRef: { height, timestamp },
    agentIdentity: evaluation.agent,
    verifierVersion: VERSION,
  };
  return {
    status: "VALID",
    receipt: exported,
    receiptId: anchor.receiptId,
    anchor: computed,
    exportHash: receiptHash(exported),
  };
}

/** Read only. The caller supplies a trusted deployment address and Diana client. */
export async function verifyReceipt(
  client: PublicClient,
  kernel: Address,
  txHash: Hash,
  claimedReceipt?: unknown,
): Promise<Verification> {
  try {
    if ((await client.getChainId()) !== SUPPORTED_EVM_CHAIN_ID)
      return invalid("Expected Diana EVM chain 9800");
    const [receipt, tx, registry] = await Promise.all([
      client.getTransactionReceipt({ hash: txHash }),
      client.getTransaction({ hash: txHash }),
      client.readContract({ address: kernel, abi: kernelAbi, functionName: "registry" }),
    ]);
    if (
      tx.hash !== txHash ||
      tx.blockHash !== receipt.blockHash ||
      !tx.to ||
      !isAddressEqual(tx.to, kernel)
    )
      return invalid("The mined transaction and receipt disagree");
    const [block, registryOwner] = await Promise.all([
      client.getBlock({ blockHash: receipt.blockHash }),
      client.readContract({ address: registry, abi: registryAbi, functionName: "kernel" }),
    ]);
    if (block.number !== receipt.blockNumber || !isAddressEqual(registryOwner, kernel))
      return invalid("The block or registry does not match the configured deployment");
    const verified = evaluateReceiptEvidence({
      txHash,
      receipt,
      input: tx.input,
      kernel,
      registry,
      blockTimestamp: block.timestamp,
    });
    if (verified.status !== "VALID") return verified;
    const anchor = await client.readContract({
      address: registry,
      abi: registryAbi,
      functionName: "receiptHashes",
      args: [verified.receiptId],
    });
    if (anchor !== verified.anchor)
      return invalid("Registry storage does not match the receipt commitment");
    if (claimedReceipt !== undefined) {
      try {
        const expected = canonicalJson(claimedReceipt as Parameters<typeof canonicalJson>[0]);
        if (expected !== serializeReceipt(verified.receipt))
          return invalid("The supplied receipt differs from chain evidence");
      } catch {
        return invalid("The supplied receipt is outside the canonical format");
      }
    }
    return verified;
  } catch {
    return incomplete("Diana did not provide complete verification evidence");
  }
}
