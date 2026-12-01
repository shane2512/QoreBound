import { describe, expect, it } from "vitest";
import { createAgentAccess } from "../../apps/extension/background/agent-access.js";
import { demoOrigin } from "../../apps/extension/background/site-access.js";
import { decodeManualSend } from "../../packages/transaction-decoder/src/index.js";

const owner = "qor1tjuenuc0cngna0ufhqy0hhp0hq86f72gy8d2x6";
const recipient = "qor1925c5s4w4pjvdmfqk2mg9vg434aqfsu4sumur7";
const other = "qor18gkv3hqykjpjf6whc7xzsfyd7l4c2xaxnfvqw8";
const amount = "1000000";

function transaction(to = recipient, units = amount) {
  const send = decodeManualSend({ kind: "send", recipient: to, amountUqor: units }, owner);
  return { chainId: send.chainId, messages: [send.message], fee: send.fee };
}

function setup() {
  let saved: Record<string, unknown> = {};
  const state = { owner, connected: true, now: 1000 };
  const gate = createAgentAccess(
    {
      get: async () => saved,
      set: async (record) => {
        saved = record;
      },
      remove: async () => {
        saved = {};
      },
    },
    async () => state.connected,
    async () => state.owner,
    () => state.now,
  );
  return { gate, state, issue: () => gate.issue(recipient, amount) };
}

describe("extension agent proposals", () => {
  it("records at most one unsigned proposal across concurrent submissions", async () => {
    const { gate, issue } = setup();
    const grant = await issue();
    const request = () => gate.propose(grant.id, demoOrigin, transaction());
    const results = await Promise.allSettled([request(), request()]);
    expect(results.map((result) => result.status)).toEqual(["fulfilled", "rejected"]);
    await expect(gate.status()).resolves.toEqual({
      ...grant,
      proposal: { recipient, amountUqor: amount },
    });
  });

  it("rejects mutated transactions and leaves the capability available", async () => {
    const { gate, issue } = setup();
    const grant = await issue();
    const tx = transaction();
    const changedAsset = transaction();
    changedAsset.messages[0]!.value.amount[0]!.denom = "fUSD";
    const wrongMethod = transaction();
    wrongMethod.messages[0]!.typeUrl = "/cosmos.authz.v1beta1.MsgExec";
    for (const candidate of [
      transaction(other),
      transaction(recipient, "1000001"),
      changedAsset,
      wrongMethod,
      { ...tx, chainId: "other-chain" },
      { ...tx, fee: { ...tx.fee, gas: "1" } },
    ]) {
      await expect(gate.propose(grant.id, demoOrigin, candidate)).rejects.toThrow();
    }
    await expect(gate.status()).resolves.toEqual(grant);
  });

  it("fails closed for another origin, another sender, disconnected sites and expired grants", async () => {
    const { gate, state, issue } = setup();
    const grant = await issue();
    await expect(gate.propose(grant.id, "https://example.com", transaction())).rejects.toThrow();
    const foreign = transaction();
    foreign.messages[0]!.value.fromAddress = other;
    await expect(gate.propose(grant.id, demoOrigin, foreign)).rejects.toThrow();
    state.connected = false;
    await expect(gate.propose(grant.id, demoOrigin, transaction())).rejects.toThrow();
    await expect(gate.status()).resolves.toBeUndefined();
    state.connected = true;
    state.now = grant.expiresAt;
    await expect(gate.propose(grant.id, demoOrigin, transaction())).rejects.toThrow("expired");
  });

  it("queues while locked but requires the bound wallet to consume a proposal once", async () => {
    const { gate, state, issue } = setup();
    const grant = await issue();
    state.owner = "";
    await gate.propose(grant.id, demoOrigin, transaction());
    await expect(gate.consume(grant.id, other)).rejects.toThrow("another wallet");
    const decisions = await Promise.allSettled([
      gate.consume(grant.id, owner),
      gate.consume(grant.id, owner),
    ]);
    expect(decisions.map((decision) => decision.status)).toEqual(["fulfilled", "rejected"]);
    await expect(gate.pendingProposal(grant.id)).rejects.toThrow("no longer available");
  });

  it("prevents signing a declined, expired or disconnected proposal", async () => {
    const { gate, state, issue } = setup();
    const grant = await issue();
    await gate.propose(grant.id, demoOrigin, transaction());
    state.connected = false;
    await expect(gate.consume(grant.id, owner)).rejects.toThrow("no longer available");
    state.connected = true;
    state.now = grant.expiresAt;
    await expect(gate.consume(grant.id, owner)).rejects.toThrow("no longer available");
    const next = await issue();
    await gate.propose(next.id, demoOrigin, transaction());
    await gate.decline(next.id);
    await expect(gate.consume(next.id, owner)).rejects.toThrow("no longer available");
  });

  it("rejects old capability IDs after revocation or replacement", async () => {
    const { gate, issue } = setup();
    const grant = await issue();
    await gate.revoke();
    await expect(gate.propose(grant.id, demoOrigin, transaction())).rejects.toThrow();
    expect((await issue()).id).not.toBe(grant.id);
    await expect(gate.propose(grant.id, demoOrigin, transaction())).rejects.toThrow();
  });
});
