import { ML_DSA_87_SIGNATURE_LENGTH } from "@qorechain/sdk";
import { encodeFunctionData, keccak256, stringToHex, type Hex } from "viem";
import { afterEach, expect, it, vi } from "vitest";
import { createConfidentialRequest } from "../../apps/dashboard/confidential-client.js";
import { LIVE_ASSET, parsePaymentFile } from "../../apps/dashboard/live-payment.js";
import { recipientFixture } from "../../packages/crypto-adapter/test/recipient-fixture.js";
import {
  derivePolicyId,
  policyHash,
  type PolicyFields,
} from "../../packages/policy-types/src/index.js";
import { kernelAbi } from "../../packages/policy-types/src/kernel-abi.js";

afterEach(() => vi.unstubAllGlobals());

it("only accepts sealed files whose signed calldata binds the file's exact policy and recipient", async () => {
  const recipient = await recipientFixture();
  vi.stubGlobal("fetch", async (url: string) => recipient.registry(url));
  const salt = ("0x" + "ab".repeat(32)) as Hex;
  const owner = "0x0000000000000000000000000000000000000001";
  const payee = "0x0000000000000000000000000000000000000002";
  const policyId = derivePolicyId(owner, salt);
  const encrypted = await createConfidentialRequest(
    new TextEncoder().encode("test invoice file"),
    { ...recipient.binding, policyId },
    recipient.card,
  );
  const policy: PolicyFields = {
    policyId,
    version: 1,
    owner,
    recipient: payee,
    agentIdentity: recipient.binding.recipient,
    asset: LIVE_ASSET,
    target: LIVE_ASSET,
    maxAmount: "15",
    budget: "15",
    startTime: 1,
    expiry: 100,
    executionLimit: 1,
    authMode: "pq-required",
    requestCommitment: encrypted.commitment,
  };
  const intent = {
    version: 1n,
    cosmosChainHash: keccak256(stringToHex("qorechain-diana")),
    evmChainId: 9800n,
    policyId,
    policyHash: policyHash(policy),
    requestCommitment: encrypted.commitment,
    agentAddress: policy.agentIdentity,
    recipient: payee,
    asset: LIVE_ASSET,
    target: LIVE_ASSET,
    amount: 12n,
    nonce: recipient.binding.nonce,
    validAfter: 1n,
    validUntil: 100n,
    toolDigest: recipient.binding.nonce,
  } as const;
  // Structural parser fixture. The live create and submit routes verify cryptography against Diana.
  const signature = ("0x" + "ab".repeat(ML_DSA_87_SIGNATURE_LENGTH)) as Hex;
  const submission = encodeFunctionData({
    abi: kernelAbi,
    functionName: "submit",
    args: [intent, signature],
  });
  const file = { salt, policy, encrypted, submission };
  expect(parsePaymentFile(file).amount).toBe(12n);
  expect(() =>
    parsePaymentFile({ ...file, policy: { ...policy, recipient: policy.agentIdentity } }),
  ).toThrow("does not match the protected rule");
  expect(() =>
    parsePaymentFile({ ...file, encrypted: { ...encrypted, commitment: salt } }),
  ).toThrow("sealed bill commitment");
  expect(() => parsePaymentFile({ ...file, plaintext: "test invoice file" })).toThrow(
    "only the sealed bill",
  );
});
