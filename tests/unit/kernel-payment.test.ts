import { ML_DSA_87_SIGNATURE_LENGTH } from "@qorechain/sdk";
import { encodeFunctionData, keccak256, stringToHex, type Hex } from "viem";
import { describe, expect, it } from "vitest";
import { kernelAbi } from "../../packages/policy-types/src/kernel-abi.js";
import {
  decodeKernelProposal,
  paymentKernel,
} from "../../packages/qorechain-adapter/src/kernel-payment.js";

const blob = (value: string, bytes: number) => ("0x" + value.repeat(bytes)) as Hex;
const asset = "0x41aa0ab4efbcd0929349cd09b64489fb0761ee63";
const intent = {
  version: 1n,
  cosmosChainHash: keccak256(stringToHex("qorechain-diana")),
  evmChainId: 9800n,
  policyId: blob("01", 32),
  policyHash: blob("02", 32),
  requestCommitment: blob("03", 32),
  agentAddress: "0x2aA98a42aea864c6Ed20b2b682b1158d7A04c395" as const,
  recipient: "0x2af4f26fb1bc5f55fdd72acbb7ca8c16b85ce6fd" as const,
  asset,
  target: asset,
  amount: 1n,
  nonce: blob("04", 32),
  validAfter: 100n,
  validUntil: 200n,
  toolDigest: blob("05", 32),
} as const;
const shapeOnly = blob("aa", ML_DSA_87_SIGNATURE_LENGTH);
function encode(
  fields: ReturnType<typeof decodeKernelProposal>["args"][0] = intent,
  signature = shapeOnly,
) {
  return encodeFunctionData({ abi: kernelAbi, functionName: "submit", args: [fields, signature] });
}

describe("kernel proposal decoding before Diana simulation", () => {
  it("accepts the exact submit encoding with an ML-DSA-shaped byte fixture", () => {
    const input = encode();
    expect(decodeKernelProposal(input).input).toBe(input);
  });

  it("rejects other methods, trailing data, other chains and classical-only proofs", () => {
    for (const input of [
      encodeFunctionData({ abi: kernelAbi, functionName: "registry" }),
      encode() + "00",
      encode({ ...intent, evmChainId: 9801n }),
      encode({ ...intent, target: paymentKernel }),
      encode(intent, "0x"),
    ])
      expect(() => decodeKernelProposal(input)).toThrow();
  });
});
