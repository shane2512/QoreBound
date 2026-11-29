import { evmWindowCost, evmWindowStatus } from "@qorechain/evm/window";
import {
  isAddressEqual,
  keccak256,
  parseEventLogs,
  stringToHex,
  type Address,
  type PublicClient,
  type WalletClient,
} from "viem";
import { SUPPORTED_EVM_CHAIN_ID, TESTNET_ENDPOINTS } from "../../packages/config/src/index.js";
import { signIntent } from "../../packages/crypto-adapter/src/index.js";
import { intentHash, REJECTION_CODES } from "../../packages/policy-types/src/index.js";
import { kernelAbi, registryAbi } from "../../packages/policy-types/src/kernel-abi.js";
import type { Proposal } from "./runtime.js";

type Approved = Extract<Proposal, { status: "PROPOSED" }>;
type ExecutionMode =
  | { mode: "mock" }
  | {
      mode: "testnet";
      kernel: Address;
      client: PublicClient;
      wallet: WalletClient;
      agent: Parameters<typeof signIntent>[1];
    };

export async function executeProposal(proposal: Approved, execution: ExecutionMode) {
  const { intent } = proposal;
  if (intentHash(intent) !== proposal.hash) throw new Error("Proposal hash mismatch");
  if (execution.mode === "mock") return { status: "SIMULATED" as const, intentHash: proposal.hash };

  const { client, wallet, kernel, agent } = execution;
  const account = wallet.account;
  if (!account || !isAddressEqual(intent.kernelAddress, kernel))
    throw new Error("Expected a relayer and the configured policy kernel");
  if (
    (await client.getChainId()) !== SUPPORTED_EVM_CHAIN_ID ||
    (await wallet.getChainId()) !== SUPPORTED_EVM_CHAIN_ID
  ) {
    throw new Error("Expected Diana on both EVM clients");
  }
  const window = await evmWindowStatus({ rest: TESTNET_ENDPOINTS.rest, address: account.address });
  const target = window.allowedTargets[0];
  if (
    !window.live ||
    window.nativeOnly ||
    window.maxTxs !== 1n ||
    window.expiryHeight - window.openedHeight > 200n ||
    window.maxValue > 2_000_000n ||
    window.allowedTargets.length !== 1 ||
    !target ||
    !isAddressEqual(target as Address, kernel)
  )
    throw new Error("Expected a current EVM window scoped to one kernel submission");

  const registry = await client.readContract({
    abi: kernelAbi,
    address: kernel,
    functionName: "registry",
  });
  const signature = signIntent(intent, agent);
  const submission = {
    abi: kernelAbi,
    address: kernel,
    functionName: "submit",
    account,
    args: [
      {
        ...intent,
        version: BigInt(intent.version),
        cosmosChainHash: keccak256(stringToHex(intent.chainId)),
        evmChainId: BigInt(intent.evmChainId),
        amount: BigInt(intent.amount),
        validAfter: BigInt(intent.validAfter),
        validUntil: BigInt(intent.validUntil),
      },
      signature,
    ],
  } as const;
  const [estimate, gasPrice] = await Promise.all([
    client.estimateContractGas(submission),
    client.getGasPrice(),
  ]);
  const gas = (estimate * 120n + 99n) / 100n;
  if (evmWindowCost({ gas, maxFeePerGas: gasPrice }) > window.remainingValue)
    throw new Error("Estimated fees exceed the relayer window");
  const nonce = await client.getTransactionCount({ address: account.address, blockTag: "pending" });
  const hash = await wallet.writeContract({
    ...submission,
    chain: wallet.chain,
    gas,
    gasPrice,
    nonce,
    type: "legacy",
  });
  const receipt = await client.waitForTransactionReceipt({ hash, timeout: 60_000 }).catch(() => {
    throw new Error(
      `Receipt not available for submitted EVM hash ${hash}. Inspect it before retrying.`,
    );
  });
  if (receipt.status !== "success" || receipt.transactionHash !== hash)
    throw new Error(`No successful receipt for EVM hash ${hash}`);
  const anchors = parseEventLogs({
    abi: registryAbi,
    eventName: "ReceiptAnchored",
    logs: receipt.logs.filter(({ address }) => isAddressEqual(address, registry)),
  }).filter(({ args }) => args.intentHash === proposal.hash && args.policyId === intent.policyId);
  const anchor = anchors[0];
  if (
    !anchor ||
    anchors.length !== 1 ||
    anchor.args.evaluation.requestCommitment !== intent.requestCommitment
  )
    throw new Error(`No matching receipt anchor for EVM hash ${hash}`);
  const result = {
    hash,
    intentHash: proposal.hash,
    receiptId: anchor.args.receiptId,
    blockNumber: receipt.blockNumber,
  };
  const code = anchor.args.evaluation.reasonCode;
  if (code !== 0) {
    const reason = REJECTION_CODES[code - 1];
    if (!reason) throw new Error(`Unknown rejection code for EVM hash ${hash}`);
    return { ...result, status: "REJECTED" as const, reason };
  }
  const payments = parseEventLogs({
    abi: kernelAbi,
    eventName: "PaymentExecuted",
    logs: receipt.logs.filter(({ address }) => isAddressEqual(address, kernel)),
  }).filter(
    ({ args }) =>
      args.intentHash === proposal.hash &&
      args.policyId === intent.policyId &&
      isAddressEqual(args.recipient, intent.recipient) &&
      isAddressEqual(args.asset, intent.asset) &&
      args.amount === BigInt(intent.amount),
  );
  if (payments.length !== 1) throw new Error(`No matching payment event for EVM hash ${hash}`);
  return { ...result, status: "EXECUTED" as const };
}
