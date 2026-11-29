import { getAddress, isAddressEqual, type Address, type Hex } from "viem";
import { openConfidentialRequest } from "../dashboard/confidential-client.js";
import { parseSealedRequest } from "../dashboard/request-wire.js";
import {
  normalizeRequestBinding,
  type RequestBinding,
} from "../../packages/crypto-adapter/src/envelope.js";
import {
  SUPPORTED_COSMOS_CHAIN_ID,
  SUPPORTED_EVM_CHAIN_ID,
} from "../../packages/config/src/index.js";
import {
  boundHash,
  intentHash,
  policyHash,
  type IntentFields,
  type PolicyFields,
} from "../../packages/policy-types/src/index.js";

export const PAYABLE_TOOLS = [
  "read_encrypted_request",
  "lookup_supplier",
  "calculate_total",
  "create_payment_intent",
  "submit_intent",
  "read_receipt",
] as const;

export interface Supplier {
  id: string;
  recipient: Address;
  asset: Address;
}

interface Invoice extends Supplier {
  amount: string;
  expiry: number;
}

export type Proposal =
  | { status: "PROPOSED"; intent: IntentFields; hash: Hex }
  | { status: "REJECTED"; reason: "INVALID_REQUEST" | "POLICY_MISMATCH" };

export interface InvoiceTask {
  encrypted: unknown;
  binding: RequestBinding;
  keys: Parameters<typeof openConfidentialRequest>[2];
}

/** Run inside the approved recipient client. The caller supplies a trusted policy snapshot. */
export function proposePayment(
  task: InvoiceTask,
  policy: PolicyFields,
  kernel: Address,
  supplier: Supplier,
  now: number,
): Proposal {
  let invoice: Invoice;
  let binding: RequestBinding;
  const request = parseSealedRequest(task.encrypted);
  if (!request) return { status: "REJECTED", reason: "INVALID_REQUEST" };
  try {
    binding = normalizeRequestBinding(task.binding);
    const bytes = openConfidentialRequest(request, binding, task.keys);
    try {
      invoice = parseInvoice(bytes);
    } finally {
      bytes.fill(0);
    }
  } catch {
    return { status: "REJECTED", reason: "INVALID_REQUEST" };
  }

  const { amount, expiry, recipient, asset } = invoice;
  if (
    !Number.isSafeInteger(now) ||
    binding.policyId !== policy.policyId.toLowerCase() ||
    request.commitment !== policy.requestCommitment.toLowerCase() ||
    !isAddressEqual(binding.recipient, policy.agentIdentity) ||
    invoice.id !== supplier.id ||
    !isAddressEqual(recipient, supplier.recipient) ||
    !isAddressEqual(asset, supplier.asset) ||
    !isAddressEqual(recipient, policy.recipient) ||
    !isAddressEqual(asset, policy.asset) ||
    !isAddressEqual(policy.target, policy.asset) ||
    now < policy.startTime ||
    expiry < now ||
    expiry > binding.expiry ||
    expiry > policy.expiry ||
    BigInt(amount) > BigInt(policy.maxAmount) ||
    (policy.budget !== null && BigInt(amount) > BigInt(policy.budget))
  ) {
    return { status: "REJECTED", reason: "POLICY_MISMATCH" };
  }

  const intent: IntentFields = {
    kernelAddress: getAddress(kernel),
    version: 1,
    chainId: SUPPORTED_COSMOS_CHAIN_ID,
    evmChainId: SUPPORTED_EVM_CHAIN_ID,
    policyId: binding.policyId,
    policyHash: policyHash(policy),
    requestCommitment: request.commitment,
    agentAddress: binding.recipient,
    recipient,
    asset,
    target: policy.target,
    amount,
    nonce: binding.nonce,
    validAfter: policy.startTime,
    validUntil: expiry,
    toolDigest: boundHash("agent-tools", [...PAYABLE_TOOLS]),
  };
  return { status: "PROPOSED", intent, hash: intentHash(intent) };
}

function parseInvoice(bytes: Uint8Array): Invoice {
  const value: unknown = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  if (typeof value !== "object" || value === null || Array.isArray(value))
    throw new Error("Invalid invoice");
  const fields = value as Record<string, unknown>;
  const { supplierId, recipient, asset, amount, expiry } = fields;
  if (
    typeof supplierId !== "string" ||
    typeof recipient !== "string" ||
    typeof asset !== "string" ||
    typeof amount !== "string" ||
    !/^[1-9][0-9]{0,77}$/.test(amount) ||
    typeof expiry !== "number" ||
    !Number.isSafeInteger(expiry) ||
    Object.keys(fields).some(
      (key) => !["supplierId", "recipient", "asset", "amount", "expiry", "memo"].includes(key),
    )
  )
    throw new Error("Invalid invoice");
  return {
    id: supplierId,
    recipient: getAddress(recipient),
    asset: getAddress(asset),
    amount,
    expiry,
  };
}
