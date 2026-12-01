import { decodeNativeSend } from "../../transaction-decoder/src/index.js";
import type { AgentCapability } from "../../shared-types/src/vault-messages.js";

/** Evaluation permits one human review; it never returns a signer or authority to broadcast. */
export function reviewAgentProposal(
  capability: AgentCapability,
  context: { origin: string; owner: string; now: number },
  transaction: unknown,
) {
  if (context.origin !== capability.origin || context.owner !== capability.owner)
    throw new Error("Agent capability is bound to another origin or wallet.");
  if (!Number.isSafeInteger(context.now) || context.now >= capability.expiresAt)
    throw new Error("Agent capability expired.");
  if (capability.proposal) throw new Error("This one-use agent capability already has a proposal.");
  const reviewed = decodeNativeSend(transaction, context.owner);
  if (reviewed.recipient !== capability.recipient)
    throw new Error("The proposal recipient is outside the agent capability.");
  if (BigInt(reviewed.amountUqor) > BigInt(capability.maxAmountUqor))
    throw new Error("The proposal amount exceeds the agent capability.");
  return { recipient: reviewed.recipient, amountUqor: reviewed.amountUqor };
}
