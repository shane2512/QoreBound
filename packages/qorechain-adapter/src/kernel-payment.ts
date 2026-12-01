import { evmAccountFromPrivateKey } from "@qorechain/evm";
import { evmWindowCost, evmWindowStatus } from "@qorechain/evm/window";
import { ML_DSA_87_SIGNATURE_LENGTH, type UnifiedAccount } from "@qorechain/sdk";
import {
  createPublicClient,
  decodeFunctionData,
  encodeFunctionData,
  erc20Abi,
  http,
  isAddressEqual,
  keccak256,
  parseAbi,
  stringToHex,
  zeroAddress,
  type Address,
  type Hex,
} from "viem";
import { verifyReceipt } from "../../../apps/verifier/verify-receipt.js";
import {
  SUPPORTED_COSMOS_CHAIN_ID,
  SUPPORTED_EVM_CHAIN_ID,
  TESTNET_ENDPOINTS,
} from "../../config/src/index.js";
import { REJECTION_CODES } from "../../policy-types/src/index.js";
import { kernelAbi } from "../../policy-types/src/kernel-abi.js";
import { broadcast, prepareKernelWindow, readReceipt } from "./index.js";

export const paymentKernel = "0x9C6373e8623bEcB0eEd67348BB4edB0086c0c779";
export const windowBlocks = 200;
export const windowFeeCapUqor = 2_000_000n;
const kernelCodeHash = "0x05a5337c5fd88ef6dddf6f43b27a33e6106c230d8898ee0eeb9f2b006dd472d6";
const testTokenCodeHash = "0x7505647b5439974b246cc68cf172d72dbabb12de221e4ce1368a866360474698";
const cosmosHash = keccak256(stringToHex(SUPPORTED_COSMOS_CHAIN_ID));
const policyAbi = parseAbi([
  "function getPolicy(bytes32 policyId) view returns ((uint256 version,address owner,address agentIdentity,address recipient,address asset,address target,uint256 maxAmount,uint256 budget,uint256 startTime,uint256 expiry,uint256 executionLimit,uint256 authMode,bytes32 requestCommitment) policy)",
  "function policyState(bytes32 policyId) view returns (bytes32 policyHash,bool revoked,uint256 executions,uint256 spent)",
]);
const client = createPublicClient({
  transport: http(TESTNET_ENDPOINTS.evmRpc, { timeout: 12_000, retryCount: 0 }),
});

export class KernelPaymentError extends Error {}

export function decodeKernelProposal(data: string) {
  if (!/^0x(?:[a-f0-9]{2})+$/i.test(data) || data.length > 14_000)
    throw new KernelPaymentError("Paste a signed Bound kernel proposal.");
  const input = data.toLowerCase() as Hex;
  try {
    const call = decodeFunctionData({ abi: kernelAbi, data: input });
    if (call.functionName !== "submit") throw new Error();
    const [intent, signature] = call.args;
    if (
      encodeFunctionData({ abi: kernelAbi, functionName: "submit", args: call.args }) !== input ||
      signature.length !== 2 + 2 * ML_DSA_87_SIGNATURE_LENGTH ||
      intent.version !== 1n ||
      intent.cosmosChainHash !== cosmosHash ||
      intent.evmChainId !== BigInt(SUPPORTED_EVM_CHAIN_ID) ||
      !isAddressEqual(intent.asset, intent.target) ||
      isAddressEqual(intent.recipient, zeroAddress) ||
      intent.amount <= 0n ||
      intent.validAfter > intent.validUntil
    )
      throw new Error();
    return { input, args: call.args };
  } catch {
    throw new KernelPaymentError("The proposal is malformed or outside the Diana kernel scope.");
  }
}

async function assertNetwork() {
  if ((await client.getChainId()) !== SUPPORTED_EVM_CHAIN_ID)
    throw new KernelPaymentError("The EVM endpoint did not confirm Diana.");
}

export async function reviewKernelProposal(data: string, relayer: Address) {
  const { input, args } = decodeKernelProposal(data);
  const [intent] = args;
  await assertNetwork();
  const [kernelCode, assetCode] = await Promise.all([
    client.getCode({ address: paymentKernel }),
    client.getCode({ address: intent.asset }),
  ]);
  if (
    !kernelCode ||
    keccak256(kernelCode) !== kernelCodeHash ||
    !assetCode ||
    keccak256(assetCode) !== testTokenCodeHash
  )
    throw new KernelPaymentError(
      "The proposal must use the deployed Bound kernel and verified BOUNDTEST code.",
    );
  const request = {
    address: paymentKernel,
    abi: kernelAbi,
    functionName: "submit",
    args,
    account: relayer,
  } as const;
  const { result } = await client.simulateContract(request);
  if (!result[0] || result[1] !== 0)
    throw new KernelPaymentError(
      "Diana rejected the proposal: " + (REJECTION_CODES[result[1] - 1] ?? "UNKNOWN_REJECTION"),
    );
  const [policy, state] = await Promise.all([
    client.readContract({
      address: paymentKernel,
      abi: policyAbi,
      functionName: "getPolicy",
      args: [intent.policyId],
    }),
    client.readContract({
      address: paymentKernel,
      abi: policyAbi,
      functionName: "policyState",
      args: [intent.policyId],
    }),
  ]);
  if (
    state[0] !== intent.policyHash ||
    state[1] ||
    policy.budget === 0n ||
    state[3] + intent.amount > policy.budget ||
    state[2] >= policy.executionLimit
  )
    throw new KernelPaymentError(
      "The proposal needs an active on-chain policy with a remaining lifetime budget.",
    );
  const allowance = await client.readContract({
    address: intent.asset,
    abi: erc20Abi,
    functionName: "allowance",
    args: [policy.owner, paymentKernel],
  });
  if (allowance < intent.amount || allowance > policy.budget - state[3])
    throw new KernelPaymentError(
      "The token allowance must cover this payment and stay within the remaining policy budget.",
    );
  return {
    input,
    view: {
      recipient: intent.recipient,
      asset: intent.asset,
      amount: intent.amount.toString(),
      policyId: intent.policyId,
      owner: policy.owner,
      remainingBudget: (policy.budget - state[3]).toString(),
    },
  };
}

function readWindow(account: UnifiedAccount) {
  return evmWindowStatus({
    rest: TESTNET_ENDPOINTS.rest,
    address: account.cosmos,
    fetch: (input) => fetch(input, { signal: AbortSignal.timeout(10_000) }),
  });
}

export async function relayKernelProposal(
  account: UnifiedAccount,
  data: string,
  assertActive: () => void,
  recordWindow: (hash: string) => Promise<void>,
  recordSubmission: (hash: Hex) => Promise<void>,
) {
  const signer = evmAccountFromPrivateKey(account.privateKey as Hex);
  if (!isAddressEqual(signer.address, account.evm as Address))
    throw new KernelPaymentError("The relay signer does not match the unlocked wallet.");
  const { input } = await reviewKernelProposal(data, signer.address);
  const tx = { account: signer.address, to: paymentKernel, data: input, value: 0n } as const;
  const [estimate, gasPrice, priorWindow] = await Promise.all([
    client.estimateGas(tx),
    client.getGasPrice(),
    readWindow(account),
  ]);
  const gas = (estimate * 120n + 99n) / 100n;
  const cost = evmWindowCost({ gas, maxFeePerGas: gasPrice });
  if (cost > windowFeeCapUqor)
    throw new KernelPaymentError("The EVM fee estimate exceeds the approved cap.");
  if (priorWindow.live)
    throw new KernelPaymentError(
      "This wallet already has an active EVM window. Wait for it to end before relaying.",
    );
  assertActive();
  const native = await prepareKernelWindow(
    account,
    paymentKernel,
    windowBlocks,
    windowFeeCapUqor,
    assertActive,
  );
  assertActive();
  await recordWindow(native.hash);
  if ((await broadcast(native.bytes, native.hash, assertActive)) === "rejected")
    throw new KernelPaymentError("Diana rejected the EVM window transaction.");
  for (let attempt = 0; attempt < 16; attempt += 1) {
    assertActive();
    const receipt = await readReceipt(native.hash, "send");
    if (receipt.status === "confirmed") break;
    if (receipt.status !== "pending" || attempt === 15)
      throw new KernelPaymentError(
        "The hybrid EVM window could not be confirmed. Inspect its transaction before retrying.",
      );
    await new Promise((resolve) => setTimeout(resolve, 1250));
  }
  await reviewKernelProposal(input, signer.address);
  const [window, nonce] = await Promise.all([
    readWindow(account),
    client.getTransactionCount({ address: signer.address, blockTag: "pending" }),
  ]);
  const target = window.allowedTargets[0];
  if (
    !window.live ||
    window.nativeOnly ||
    window.maxTxs !== 1n ||
    window.remainingTxs !== 1n ||
    window.expiryHeight - window.openedHeight > BigInt(windowBlocks) ||
    window.maxValue !== windowFeeCapUqor ||
    cost > window.remainingValue ||
    window.allowedTargets.length !== 1 ||
    !target ||
    !isAddressEqual(target as Address, paymentKernel)
  )
    throw new KernelPaymentError("Diana did not confirm the approved one-transaction window.");
  assertActive();
  const signed = await signer.signTransaction({
    chainId: SUPPORTED_EVM_CHAIN_ID,
    type: "legacy",
    to: paymentKernel,
    data: input,
    value: 0n,
    gas,
    gasPrice,
    nonce,
  });
  const hash = keccak256(signed);
  assertActive();
  await recordSubmission(hash);
  assertActive();
  const submitted = await client.sendRawTransaction({ serializedTransaction: signed });
  if (submitted !== hash)
    throw new KernelPaymentError("Diana returned a different EVM transaction hash.");
  return hash;
}

export async function readKernelReceipt(hash: Hex) {
  return verifyReceipt(client, paymentKernel, hash);
}
