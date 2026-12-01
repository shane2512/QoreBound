import { reviewAgentProposal } from "../../../packages/policy-engine/src/native-capability.js";
import type { AgentCapability } from "../../../packages/shared-types/src/vault-messages.js";
import { decodeManualSend } from "../../../packages/transaction-decoder/src/index.js";
import { demoOrigin } from "./site-access.js";

const key = "qorebound.demoAgentCapability";
type Storage = {
  get(key: string): Promise<Record<string, unknown>>;
  set(record: Record<string, unknown>): Promise<void>;
  remove(key: string): Promise<void>;
};

export function createAgentAccess(
  storage: Storage,
  isConnected: () => Promise<boolean>,
  getOwner: () => Promise<string>,
  now = Date.now,
  proposalOrigin = demoOrigin,
) {
  let pending: Promise<unknown> = Promise.resolve();
  function serialize<T>(operation: () => Promise<T>) {
    const current = pending.then(operation);
    pending = current.catch(() => undefined);
    return current;
  }

  async function current() {
    return (await storage.get(key))[key] as AgentCapability | undefined;
  }
  async function pendingProposal(id: string) {
    const capability = await current();
    if (
      !(await isConnected()) ||
      capability?.id !== id ||
      !capability.proposal ||
      now() >= capability.expiresAt
    )
      throw new Error("Payment proposal is no longer available.");
    return { ...capability, proposal: capability.proposal };
  }

  return {
    status: () => serialize(async () => ((await isConnected()) ? current() : undefined)),
    issue: (recipient: string, amountUqor: string) =>
      serialize(async () => {
        if (!(await isConnected()))
          throw new Error("Approve the demo site before creating a capability.");
        const owner = await getOwner();
        const reviewed = decodeManualSend({ kind: "send", recipient, amountUqor }, owner);
        const capability: AgentCapability = {
          id: crypto.randomUUID(),
          origin: proposalOrigin,
          owner,
          recipient: reviewed.recipient,
          maxAmountUqor: reviewed.amountUqor,
          expiresAt: now() + 10 * 60_000,
        };
        await storage.set({ [key]: capability });
        return capability;
      }),
    revoke: () =>
      serialize(async () => {
        await storage.remove(key);
      }),
    propose: (id: string, origin: string, transaction: unknown) =>
      serialize(async () => {
        if (!(await isConnected()))
          throw new Error("Approve the demo site before creating a capability.");
        const capability = await current();
        if (!capability || id !== capability.id) throw new Error("No matching agent capability.");
        const proposal = reviewAgentProposal(
          capability,
          { origin, owner: capability.owner, now: now() },
          transaction,
        );
        await storage.set({ [key]: { ...capability, proposal } });
      }),
    pendingProposal: (id: string) => serialize(() => pendingProposal(id)),
    decline: (id: string) =>
      serialize(async () => {
        await pendingProposal(id);
        await storage.remove(key);
      }),
    consume: (id: string, owner: string) =>
      serialize(async () => {
        const capability = await pendingProposal(id);
        if (capability.owner !== owner)
          throw new Error("Payment proposal belongs to another wallet.");
        await storage.remove(key);
      }),
  };
}
