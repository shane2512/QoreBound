import {
  encodeAbiParameters,
  encodeEventTopics,
  encodeFunctionData,
  keccak256,
  stringToHex,
  type PublicClient,
  type TransactionReceipt,
} from "viem";
import { describe, expect, it } from "vitest";
import {
  evaluateReceiptEvidence,
  serializeReceipt,
  verifyReceipt,
} from "../../apps/verifier/verify-receipt.js";
import {
  intentHash,
  onchainReceiptHash,
  type IntentFields,
} from "../../packages/policy-types/src/index.js";
import { kernelAbi, registryAbi } from "../../packages/policy-types/src/kernel-abi.js";

// Synthetic unit-test data only. Live evidence is recorded under deployments/.
const digest = (label: string) => keccak256(stringToHex(`unit receipt ${label}`));
const kernel = "0x0000000000000000000000000000000000000001" as const;
const registry = "0x0000000000000000000000000000000000000002" as const;
const agent = "0x0000000000000000000000000000000000000003" as const;
const recipient = "0x0000000000000000000000000000000000000004" as const;
const asset = "0x0000000000000000000000000000000000000005" as const;
const txHash = digest("tx");
const blockHash = digest("block");
const receiptId = "0x0000000000000000000000000000000000000000000000000000000000000002";
const intent: IntentFields = {
  version: 1,
  chainId: "qorechain-diana",
  evmChainId: 9800,
  kernelAddress: kernel,
  policyId: digest("policy"),
  policyHash: digest("policy hash"),
  requestCommitment: digest("request"),
  agentAddress: agent,
  recipient,
  asset,
  target: asset,
  amount: "100",
  nonce: digest("nonce"),
  validAfter: 10,
  validUntil: 20,
  toolDigest: digest("tool"),
};
const submission = {
  ...intent,
  version: 1n,
  evmChainId: 9800n,
  cosmosChainHash: keccak256(stringToHex(intent.chainId)),
  amount: 100n,
  validAfter: 10n,
  validUntil: 20n,
};
const signedHash = intentHash(intent);
const blockTimestamp = 15n;
const blockNumber = 300n;
type Log = TransactionReceipt["logs"][number];

function fixture(rejected = false) {
  const reasonCode = rejected ? "CLASSICAL_ONLY_AUTHORIZATION" : null;
  const anchor = onchainReceiptHash({
    evmChainId: 9800,
    kernelAddress: kernel,
    sequence: 2n,
    policyId: intent.policyId,
    policyHash: intent.policyHash,
    intentHash: signedHash,
    requestCommitment: intent.requestCommitment,
    nonce: intent.nonce,
    agentIdentity: agent,
    reasonCode,
    blockNumber,
    timestamp: blockTimestamp,
  });
  const indexed = { policyId: intent.policyId, intentHash: signedHash };
  const common = {
    blockHash,
    blockNumber,
    transactionHash: txHash,
    transactionIndex: 0,
    removed: false,
  };
  const outcome: Log = rejected
    ? {
        ...common,
        address: kernel,
        logIndex: 0,
        topics: encodeEventTopics({
          abi: kernelAbi,
          eventName: "IntentRejected",
          args: indexed,
        }) as Log["topics"],
        data: encodeAbiParameters(
          [kernelAbi[3].inputs[2], kernelAbi[3].inputs[3]],
          [intent.requestCommitment, 11],
        ),
      }
    : {
        ...common,
        address: kernel,
        logIndex: 0,
        topics: encodeEventTopics({
          abi: kernelAbi,
          eventName: "PaymentExecuted",
          args: { ...indexed, recipient },
        }) as Log["topics"],
        data: encodeAbiParameters([kernelAbi[2].inputs[3], kernelAbi[2].inputs[4]], [asset, 100n]),
      };
  const evaluation = {
    ...indexed,
    policyHash: intent.policyHash,
    requestCommitment: intent.requestCommitment,
    nonce: intent.nonce,
    agent,
    reasonCode: rejected ? 11 : 0,
  };
  const event = registryAbi[2].inputs;
  const receipt: TransactionReceipt = {
    from: agent,
    to: kernel,
    contractAddress: null,
    transactionHash: txHash,
    transactionIndex: 0,
    blockHash,
    blockNumber,
    status: "success",
    type: "legacy",
    gasUsed: 0n,
    cumulativeGasUsed: 0n,
    effectiveGasPrice: 0n,
    logsBloom: "0x",
    logs: [
      outcome,
      {
        ...common,
        address: registry,
        logIndex: 1,
        topics: encodeEventTopics({
          abi: registryAbi,
          eventName: "ReceiptAnchored",
          args: { ...indexed, receiptId },
        }) as Log["topics"],
        data: encodeAbiParameters(
          [event[3], event[4], event[5], event[6], event[7]],
          [anchor, 2n, evaluation, blockNumber, blockTimestamp],
        ),
      },
    ],
  };
  const input = encodeFunctionData({
    abi: kernelAbi,
    functionName: "submit",
    args: [submission, rejected ? "0x" : `0x${"01".repeat(4627)}`],
  });
  return { txHash, receipt, input, kernel, registry, blockTimestamp, anchor };
}

describe("independent receipt verification", () => {
  it("checks payment, intent, receipt hash and canonical output from chain data", async () => {
    const data = fixture();
    const client = {
      getChainId: async () => 9800,
      getTransactionReceipt: async () => data.receipt,
      getTransaction: async () => ({ hash: txHash, blockHash, to: kernel, input: data.input }),
      getBlock: async () => ({ number: blockNumber, timestamp: blockTimestamp }),
      readContract: async ({ functionName }: { functionName: string }) => {
        if (functionName === "registry") return registry;
        if (functionName === "kernel") return kernel;
        if (functionName === "receiptHashes") return data.anchor;
        throw new Error("Unexpected chain read");
      },
    } as unknown as PublicClient;
    const result = await verifyReceipt(client, kernel, txHash);
    expect(result.status).toBe("VALID");
    if (result.status !== "VALID") throw new Error(result.reason);
    expect(result.receipt).toMatchObject({
      outcome: "EXECUTED",
      policyId: intent.policyId,
      txHash,
      intentHash: signedHash,
    });
    const exported = JSON.parse(serializeReceipt(result.receipt));
    expect((await verifyReceipt(client, kernel, txHash, exported)).status).toBe("VALID");
    expect(
      (
        await verifyReceipt(client, kernel, txHash, {
          ...exported,
          requestCommitment: digest("tampered"),
        })
      ).status,
    ).toBe("INVALID");
  });

  it("audits a rejection as a valid receipt with the kernel's reason", () => {
    expect(evaluateReceiptEvidence(fixture(true))).toMatchObject({
      status: "VALID",
      receipt: { outcome: "REJECTED", reasonCode: "CLASSICAL_ONLY_AUTHORIZATION" },
    });
  });

  it("rejects a modified block time and reports missing events separately", () => {
    const data = fixture();
    expect(evaluateReceiptEvidence({ ...data, blockTimestamp: 16n }).status).toBe("INVALID");
    expect(
      evaluateReceiptEvidence({ ...data, receipt: { ...data.receipt, logs: [] } }).status,
    ).toBe("INCOMPLETE_EVIDENCE");
  });
});
