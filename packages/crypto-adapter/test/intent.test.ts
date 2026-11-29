import { generatePqcKeypair } from "@qorechain/sdk";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { describe, expect, it } from "vitest";
import { intentHash, type IntentFields } from "../../policy-types/src/index.js";
import { signIntent, verifyIntentSignature } from "../src/index.js";

const agent = privateKeyToAccount(generatePrivateKey());
const pqc = generatePqcKeypair();
const signer = { address: agent.address, secretKey: pqc.secretKey };
const intent: IntentFields = {
  kernelAddress: "0x0000000000000000000000000000000000000001",
  version: 1,
  chainId: "qorechain-diana",
  evmChainId: 9800,
  policyId: "0x1111111111111111111111111111111111111111111111111111111111111111",
  policyHash: "0x2222222222222222222222222222222222222222222222222222222222222222",
  requestCommitment: "0x3333333333333333333333333333333333333333333333333333333333333333",
  agentAddress: agent.address,
  recipient: "0x0000000000000000000000000000000000000002",
  asset: "0x0000000000000000000000000000000000000003",
  target: "0x0000000000000000000000000000000000000003",
  amount: "100",
  nonce: "0x4444444444444444444444444444444444444444444444444444444444444444",
  validAfter: 100,
  validUntil: 200,
  toolDigest: "0x5555555555555555555555555555555555555555555555555555555555555555",
};

describe("Diana intent authorization", () => {
  it("verifies an ML-DSA-87 signature made by the official QoreChain SDK", () => {
    const signature = signIntent(intent, signer);
    expect(verifyIntentSignature(intent, signature, pqc.publicKey)).toBe(true);
    expect(verifyIntentSignature(intent, signature, generatePqcKeypair().publicKey)).toBe(false);
  });

  const mutations: [string, Partial<IntentFields>][] = [
    ["amount", { amount: "101" }],
    ["Cosmos chain ID", { chainId: "qorechain-vladi" }],
    ["EVM chain ID", { evmChainId: 9801 }],
    ["kernel", { kernelAddress: intent.recipient }],
    ["policy ID", { policyId: intent.policyHash }],
    ["policy hash", { policyHash: intent.policyId }],
    ["request commitment", { requestCommitment: intent.nonce }],
    ["nonce", { nonce: intent.policyId }],
    ["recipient", { recipient: intent.kernelAddress }],
    ["expiry", { validUntil: 201 }],
  ];
  it.each(mutations)("rejects an altered %s", (_description, changed) => {
    expect(
      verifyIntentSignature({ ...intent, ...changed }, signIntent(intent, signer), pqc.publicKey),
    ).toBe(false);
  });

  it("rejects a valid classical signature over the same intent", async () => {
    const classical = await agent.sign({ hash: intentHash(intent) });
    expect(verifyIntentSignature(intent, classical, pqc.publicKey)).toBe(false);
  });

  it("fails closed without usable post-quantum key material", () => {
    expect(() => signIntent(intent, { address: agent.address })).toThrow("PQC_UNAVAILABLE");
    expect(() => signIntent(intent, { ...signer, secretKey: new Uint8Array(32) })).toThrow(
      "PQC_UNAVAILABLE",
    );
  });

  it("refuses to sign under a different identity or network", () => {
    expect(() => signIntent(intent, { ...signer, address: intent.recipient })).toThrow(
      "SIGNER_MISMATCH",
    );
    expect(() => signIntent({ ...intent, evmChainId: 9801 }, signer)).toThrow("UNSUPPORTED_DOMAIN");
  });
});
