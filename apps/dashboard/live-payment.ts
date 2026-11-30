import {
  createPublicClient,
  decodeFunctionData,
  encodeAbiParameters,
  encodeFunctionData,
  erc20Abi,
  getAddress,
  http,
  hexToBytes,
  isAddressEqual,
  keccak256,
  parseAbi,
  stringToHex,
  type Address,
  type Hash,
  type Hex,
} from "viem";
import { ML_DSA_87_PUBLIC_KEY_LENGTH, ML_DSA_87_SIGNATURE_LENGTH, pqcVerify } from "@qorechain/sdk";
import { kernelAbi } from "../../packages/policy-types/src/kernel-abi.js";
import {
  derivePolicyId,
  policyHash,
  REJECTION_CODES,
  type PolicyFields,
} from "../../packages/policy-types/src/index.js";
import {
  TESTNET_ENDPOINTS,
  SUPPORTED_COSMOS_CHAIN_ID,
  SUPPORTED_EVM_CHAIN_ID,
} from "../../packages/config/src/index.js";
import { verifyReceipt } from "../verifier/verify-receipt.js";
import { parseSealedRequest } from "./request-wire.js";

export const LIVE_KERNEL = "0x9C6373e8623bEcB0eEd67348BB4edB0086c0c779";
export const LIVE_ASSET = getAddress("0x97143B771D34ddb9130b807b135Ae675A5a963CA");
const chainHash = keccak256(stringToHex(SUPPORTED_COSMOS_CHAIN_ID));
const policyAbi = parseAbi([
  "function createPolicy(bytes32 salt, (uint256 version,address owner,address agentIdentity,address recipient,address asset,address target,uint256 maxAmount,uint256 budget,uint256 startTime,uint256 expiry,uint256 executionLimit,uint256 authMode,bytes32 requestCommitment) policy)",
  "function policyState(bytes32 policyId) view returns (bytes32 policyHash,bool revoked,uint256 executions,uint256 spent)",
  "function revokePolicy(bytes32 policyId)",
]);
const emptyHash = "0x" + "0".repeat(64);
const intentDomain = keccak256(stringToHex("bound-v1|intent"));
const keyAbi = parseAbi([
  "function pqcKeyStatus(address account) view returns (bool registered,uint8 algorithmId,bytes pubkey,bool possessionProven)",
]);
const client = createPublicClient({
  transport: http(TESTNET_ENDPOINTS.evmRpc, { timeout: 7000, retryCount: 0 }),
});

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new Error("Expected a Bound payment file.");
  return value as Record<string, unknown>;
}
function address(value: unknown): Address {
  if (typeof value !== "string" || !/^0x[0-9a-fA-F]{40}$/.test(value))
    throw new Error("A testnet address is missing or invalid.");
  return getAddress(value);
}
function hash(value: unknown): Hash {
  if (typeof value !== "string" || !/^0x[0-9a-fA-F]{64}$/.test(value))
    throw new Error("A commitment or transaction hash is invalid.");
  return value.toLowerCase() as Hash;
}
function integer(value: unknown): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value <= 0)
    throw new Error("Invalid validity period.");
  return value;
}

export function parsePaymentFile(value: unknown) {
  const file = record(value);
  if (Object.keys(file).sort().join(",") !== "encrypted,policy,salt,submission")
    throw new Error(
      "Use a Bound payment file. It must contain only the sealed bill and its public authorization.",
    );
  const salt = hash(file.salt);
  const input = record(file.policy);
  const encrypted = parseSealedRequest(file.encrypted);
  if (!encrypted) throw new Error("The sealed bill commitment does not match.");
  const owner = address(input.owner);
  const agentIdentity = address(input.agentIdentity);
  const recipient = address(input.recipient);
  if (isAddressEqual(owner, recipient) || /^0x0{40}$/i.test(recipient))
    throw new Error("Choose a nonzero recipient distinct from the owner.");
  const asset = address(input.asset);
  if (!isAddressEqual(asset, LIVE_ASSET)) throw new Error("Use Diana fUSD for browser payments.");
  if (
    typeof input.maxAmount !== "string" ||
    !/^[1-9][0-9]{0,77}$/.test(input.maxAmount) ||
    BigInt(input.maxAmount) >= 2n ** 256n
  )
    throw new Error("The payment cap is invalid.");
  const policyId = derivePolicyId(owner, salt);
  const policy: PolicyFields = {
    policyId,
    version: 1,
    owner,
    agentIdentity,
    recipient,
    asset,
    target: asset,
    maxAmount: input.maxAmount,
    budget: input.maxAmount,
    startTime: integer(input.startTime),
    expiry: integer(input.expiry),
    executionLimit: 1,
    authMode: "pq-required",
    requestCommitment: encrypted.commitment,
  };
  if (policy.expiry <= policy.startTime) throw new Error("The rule expiry must follow its start.");
  const commitment = policyHash(policy);
  if (
    typeof file.submission !== "string" ||
    !/^0x[0-9a-fA-F]+$/.test(file.submission) ||
    file.submission.length > 18000
  )
    throw new Error("A signed agent proposal is required.");
  const submission = file.submission as Hex;
  const decoded = decodeFunctionData({ abi: kernelAbi, data: submission });
  if (decoded.functionName !== "submit") throw new Error("Expected a protected payment proposal.");
  const [intent, signature] = decoded.args;
  if (
    signature.length !== 2 + 2 * ML_DSA_87_SIGNATURE_LENGTH ||
    intent.version !== 1n ||
    intent.evmChainId !== 9800n ||
    intent.cosmosChainHash !== chainHash ||
    intent.policyId !== policyId ||
    intent.policyHash !== commitment ||
    intent.requestCommitment !== encrypted.commitment ||
    !isAddressEqual(intent.agentAddress, agentIdentity) ||
    !isAddressEqual(intent.recipient, recipient) ||
    !isAddressEqual(intent.asset, asset) ||
    !isAddressEqual(intent.target, asset) ||
    intent.amount <= 0n ||
    intent.amount > BigInt(policy.maxAmount) ||
    intent.validAfter !== BigInt(policy.startTime) ||
    intent.validUntil > BigInt(policy.expiry) ||
    intent.validUntil < intent.validAfter
  )
    throw new Error("The agent proposal does not match the protected rule.");
  return { policy, salt, commitment, args: decoded.args, submission, amount: intent.amount };
}

async function assertDiana() {
  if ((await client.getChainId()) !== SUPPORTED_EVM_CHAIN_ID)
    throw new Error("The RPC did not report Diana testnet.");
}

export async function getWalletAction(value: unknown) {
  const input = record(value);
  const operation = input.operation;
  if (!["status", "create", "approve", "submit", "revoke", "clear"].includes(String(operation)))
    throw new Error("Unknown payment action.");
  const plan = parsePaymentFile(input.file);
  const { policy, commitment, amount } = plan;
  if (!isAddressEqual(address(input.owner), policy.owner))
    throw new Error("Connect the wallet named as the rule owner.");
  await assertDiana();
  const [state, allowance, balance, decimals, block] = await Promise.all([
    client.readContract({
      address: LIVE_KERNEL,
      abi: policyAbi,
      functionName: "policyState",
      args: [policy.policyId],
    }),
    client.readContract({
      address: LIVE_ASSET,
      abi: erc20Abi,
      functionName: "allowance",
      args: [policy.owner, LIVE_KERNEL],
    }),
    client.readContract({
      address: LIVE_ASSET,
      abi: erc20Abi,
      functionName: "balanceOf",
      args: [policy.owner],
    }),
    client.readContract({ address: LIVE_ASSET, abi: erc20Abi, functionName: "decimals" }),
    client.getBlock(),
  ]);
  const created = state[0] === commitment;
  if (!created && state[0] !== emptyHash)
    throw new Error("The on-chain policy does not match this file.");
  const expired = block.timestamp > plan.args[0].validUntil;
  const ready = created && !state[1] && state[2] === 0n && !expired;
  const status = {
    owner: policy.owner,
    recipient: policy.recipient,
    agent: policy.agentIdentity,
    id: policy.policyId,
    commitment: policy.requestCommitment,
    amount: amount.toString(),
    cap: policy.maxAmount,
    decimals,
    expiry: policy.expiry,
    allowance: allowance.toString(),
    balance: balance.toString(),
    created,
    revoked: state[1],
    executed: state[2] > 0n,
    expired,
  };
  if (operation === "status") return { status };
  if (operation === "clear" && allowance > 0n)
    return {
      transaction: {
        from: policy.owner,
        to: LIVE_ASSET,
        data: encodeFunctionData({
          abi: erc20Abi,
          functionName: "approve",
          args: [LIVE_KERNEL, 0n],
        }),
      },
    };
  if (operation === "revoke" && created && !state[1])
    return {
      transaction: {
        from: policy.owner,
        to: LIVE_KERNEL,
        data: encodeFunctionData({
          abi: policyAbi,
          functionName: "revokePolicy",
          args: [policy.policyId],
        }),
      },
    };
  if (operation === "create" && !created && !expired) {
    const [registered, algorithm, key, proven] = await client.readContract({
      address: "0x0000000000000000000000000000000000000a02",
      abi: keyAbi,
      functionName: "pqcKeyStatus",
      args: [policy.agentIdentity],
    });
    const digest = keccak256(
      encodeAbiParameters(
        [{ type: "bytes32" }, { type: "address" }, kernelAbi[1].inputs[0]],
        [intentDomain, LIVE_KERNEL, plan.args[0]],
      ),
    );
    if (
      !registered ||
      !proven ||
      algorithm !== 1 ||
      key.length !== 2 + 2 * ML_DSA_87_PUBLIC_KEY_LENGTH ||
      !pqcVerify(hexToBytes(key), hexToBytes(plan.args[1]), hexToBytes(digest))
    )
      throw new Error("Diana's registered agent key did not verify the proposed payment.");
    const data = encodeFunctionData({
      abi: policyAbi,
      functionName: "createPolicy",
      args: [
        plan.salt,
        {
          ...policy,
          version: 1n,
          maxAmount: BigInt(policy.maxAmount),
          budget: BigInt(policy.maxAmount),
          startTime: BigInt(policy.startTime),
          expiry: BigInt(policy.expiry),
          executionLimit: 1n,
          authMode: 1n,
        },
      ],
    });
    return { transaction: { from: policy.owner, to: LIVE_KERNEL, data } };
  }
  if (operation === "approve" || operation === "submit") {
    if (!ready) throw new Error("The rule must be active, unexpired and unused.");
    if (balance < amount) throw new Error("The connected wallet needs enough Diana fUSD.");
    if (operation === "approve" && allowance === 0n)
      return {
        transaction: {
          from: policy.owner,
          to: LIVE_ASSET,
          data: encodeFunctionData({
            abi: erc20Abi,
            functionName: "approve",
            args: [LIVE_KERNEL, amount],
          }),
        },
      };
    if (operation === "submit" && allowance === amount) {
      const { result } = await client.simulateContract({
        address: LIVE_KERNEL,
        abi: kernelAbi,
        functionName: "submit",
        args: plan.args,
        account: policy.owner,
      });
      if (!result[0] || result[1] !== 0)
        throw new Error(
          "Diana rejected the proposal: " + (REJECTION_CODES[result[1] - 1] ?? "unknown code"),
        );
      return { transaction: { from: policy.owner, to: LIVE_KERNEL, data: plan.submission } };
    }
    throw new Error(
      "The current allowance does not match this step. Clear any existing excess allowance in the wallet before approving.",
    );
  }
  throw new Error("The rule state does not allow this action.");
}

export async function paymentReceipt(value: unknown) {
  return verifyReceipt(client, LIVE_KERNEL, hash(value));
}

export async function walletTransactionStatus(value: unknown) {
  await assertDiana();
  const receipt = await client.getTransactionReceipt({ hash: hash(value) }).catch(() => undefined);
  return receipt
    ? { status: receipt.status, block: Number(receipt.blockNumber) }
    : { status: "pending" };
}
