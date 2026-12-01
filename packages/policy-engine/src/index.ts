import { isAddressEqual, type Address } from "viem";
import type { RequestBinding } from "../../crypto-adapter/src/envelope.js";
import type { PolicyFields } from "../../policy-types/src/index.js";

export interface Supplier {
  id: string;
  recipient: Address;
  asset: Address;
}

export interface Invoice extends Supplier {
  amount: string;
  expiry: number;
}

/** The proposal path checks limits locally. The ERC-20 kernel remains the execution authority. */
export function matchesPaymentPolicy(
  invoice: Invoice,
  supplier: Supplier,
  policy: PolicyFields,
  binding: RequestBinding,
  requestCommitment: string,
  now: number,
) {
  const { amount, expiry, recipient, asset } = invoice;
  return (
    Number.isSafeInteger(now) &&
    binding.policyId === policy.policyId.toLowerCase() &&
    requestCommitment === policy.requestCommitment.toLowerCase() &&
    isAddressEqual(binding.recipient, policy.agentIdentity) &&
    invoice.id === supplier.id &&
    isAddressEqual(recipient, supplier.recipient) &&
    isAddressEqual(asset, supplier.asset) &&
    isAddressEqual(recipient, policy.recipient) &&
    isAddressEqual(asset, policy.asset) &&
    isAddressEqual(policy.target, policy.asset) &&
    now >= policy.startTime &&
    expiry >= now &&
    expiry <= binding.expiry &&
    expiry <= policy.expiry &&
    BigInt(amount) <= BigInt(policy.maxAmount) &&
    (policy.budget === null || BigInt(amount) <= BigInt(policy.budget))
  );
}
