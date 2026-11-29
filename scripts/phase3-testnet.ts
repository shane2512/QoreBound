import { randomBytes } from "node:crypto";
import { readFile } from "node:fs/promises";
import { evmAccountFromPrivateKey, qorechainTestnet } from "@qorechain/evm";
import { evmWindowCost } from "@qorechain/evm/window";
import { closeEvmWindowMsg, openEvmWindowMsg } from "@qorechain/sdk";
import {
  createPublicClient,
  createWalletClient,
  defineChain,
  encodeFunctionData,
  erc20Abi,
  getAddress,
  http,
  isAddressEqual,
  keccak256,
  parseEventLogs,
  stringToHex,
  toHex,
  type Abi,
  type Address,
  type Hash,
  type Hex,
} from "viem";
import {
  assertRequiredFeatures,
  broadcastNative,
  connectChain,
  explorerTxUrl,
  loadUnifiedAccount,
  readEvmWindow,
  readPqKeyStatus,
} from "../packages/chain-client/src/index.js";
import { loadEnv } from "../packages/config/src/index.js";
import { executeProposal } from "../apps/agent-runtime/diana.js";
import { proposePayment } from "../apps/agent-runtime/runtime.js";
import { createConfidentialRequest } from "../apps/dashboard/confidential-client.js";
import { createRequestStore } from "../apps/dashboard/request-store.js";
import { REQUESTS_PATH } from "../apps/dashboard/request-wire.js";
import { signIntent } from "../packages/crypto-adapter/src/index.js";
import { prepareTestnetRecipient } from "../packages/crypto-adapter/src/testnet-recipient.js";
import {
  derivePolicyId,
  policyHash,
  REJECTION_CODES,
  type IntentFields,
  type PolicyFields,
  type RejectionCode,
} from "../packages/policy-types/src/index.js";

// Official Diana faucet fUSD contract, also checked via symbol() and balanceOf().
const FUSD = getAddress("0x97143B771D34ddb9130b807b135Ae675A5a963CA");
const WINDOW_BUDGET_UQOR = 2_000_000n;

async function main(): Promise<void> {
  const [mode, deployedHash, tokenHash, extra] = process.argv.slice(2);
  if (
    extra !== undefined ||
    !(
      (mode === "deploy" && deployedHash === undefined) ||
      ((mode === "prove" || mode === "agent") &&
        deployedHash &&
        /^0x[0-9a-f]{64}$/i.test(deployedHash) &&
        (tokenHash === undefined || /^0x[0-9a-f]{64}$/i.test(tokenHash)))
    )
  ) {
    throw new Error(
      "Use phase3:deploy or phase3:prove/phase6:prove <kernel deployment hash> [test token deployment hash]",
    );
  }

  const [kernelArtifact, registryArtifact] = await Promise.all([
    artifact("BoundPolicyKernel"),
    artifact("ReceiptRegistry"),
  ]);
  const env = loadEnv();
  const mnemonic = env.ownerMnemonic;
  if (!mnemonic)
    throw new Error("The testnet proof requires the disposable owner mnemonic in .env");
  const chain = await connectChain(env);
  assertRequiredFeatures(chain);
  const owner = await loadUnifiedAccount(mnemonic);
  const ownerKey = evmAccountFromPrivateKey(owner.privateKey as Hex);
  if (!isAddressEqual(ownerKey.address, getAddress(owner.evm))) {
    throw new Error("The EVM signer does not match the unified account");
  }
  const pqStatus = await readPqKeyStatus(chain.endpoints.rest, owner.cosmos);
  if (!pqStatus.registered) throw new Error("Complete the funded Phase 2 key registration first");

  const transport = http(chain.endpoints.evmRpc, { timeout: 20_000, retryCount: 0 });
  const evmChain = defineChain({
    id: qorechainTestnet.id,
    name: qorechainTestnet.name,
    nativeCurrency: qorechainTestnet.nativeCurrency,
    rpcUrls: qorechainTestnet.rpcUrls,
  });
  const client = createPublicClient({ chain: evmChain, transport });
  const wallet = createWalletClient({ account: ownerKey, chain: evmChain, transport });
  console.log(`Diana ${chain.evmChainId}, owner ${ownerKey.address}`);

  async function native(message: { typeUrl: string; value: unknown }, label: string) {
    const tx = await broadcastNative({
      account: owner,
      endpoints: chain.endpoints,
      messages: [message],
    });
    console.log(`${label} code=${tx.code} ${explorerTxUrl(env.explorer, tx.txHash)}`);
    if (tx.code !== 0) throw new Error(`${label} was refused (code ${tx.code})`);
  }

  async function scopedWindow<T>(
    maxTxs: number,
    allowedTargets: Address[],
    action: () => Promise<T>,
  ) {
    const existing = await readEvmWindow(chain.endpoints.rest, owner.cosmos);
    if (existing.live) throw new Error("The owner already has an active EVM window");
    await native(
      openEvmWindowMsg({
        sender: owner.cosmos,
        blocks: 200,
        maxTxs,
        maxValue: WINDOW_BUDGET_UQOR,
        allowedTargets,
      }),
      "Opened EVM window",
    );
    try {
      const opened = await readEvmWindow(chain.endpoints.rest, owner.cosmos);
      const actualTargets = new Set(opened.allowedTargets.map((address) => address.toLowerCase()));
      if (
        !opened.live ||
        opened.nativeOnly ||
        opened.remainingTxs !== BigInt(maxTxs) ||
        opened.remainingValue !== WINDOW_BUDGET_UQOR ||
        actualTargets.size !== allowedTargets.length ||
        allowedTargets.some((address) => !actualTargets.has(address.toLowerCase()))
      ) {
        throw new Error("Diana did not report the expected EVM authorization scope");
      }
      windowUsed = 0n;
      return await action();
    } finally {
      // A completed or failed run may leave an unused slot. The limit and expiry
      // still apply if chain access is lost before we can close the window.
      try {
        if ((await readEvmWindow(chain.endpoints.rest, owner.cosmos)).live) {
          await native(closeEvmWindowMsg(owner.cosmos), "Closed EVM window");
        }
      } catch {
        console.error(
          "Could not confirm window cleanup. Check the window status before rerunning.",
        );
        process.exitCode = 1;
      }
    }
  }

  let windowUsed = 0n;
  async function evmTransaction(label: string, data: Hex, to?: Address) {
    const tx = to ? { data, to } : { data };
    const gasEstimate = await client.estimateGas({ account: ownerKey.address, ...tx });
    const gas = (gasEstimate * 120n + 99n) / 100n;
    const gasPrice = await client.getGasPrice();
    windowUsed += evmWindowCost({ gas, maxFeePerGas: gasPrice });
    if (windowUsed > WINDOW_BUDGET_UQOR)
      throw new Error("Estimated fees exceed the EVM window budget");
    const nonce = await client.getTransactionCount({
      address: ownerKey.address,
      blockTag: "pending",
    });
    const hash = await wallet.sendTransaction({ ...tx, gas, gasPrice, nonce });
    console.log(`${label} submitted EVM hash ${hash}`);
    const receipt = await client.waitForTransactionReceipt({ hash, timeout: 60_000 });
    if (receipt.transactionHash !== hash)
      throw new Error(`${label} was replaced by another transaction`);
    if (receipt.status !== "success")
      throw new Error(`${label} reverted. Inspect the printed transaction.`);
    const blockUrl = `${env.explorer.replace(/\/+$/, "")}/block/${receipt.blockNumber}`;
    console.log(`${label} confirmed at block ${receipt.blockNumber} ${blockUrl}`);
    return receipt;
  }

  if (mode === "deploy") {
    // Native-only and target-restricted windows reject contract creation.
    const receipt = await scopedWindow(1, [], () =>
      evmTransaction("BoundPolicyKernel deployment", kernelArtifact.bytecode),
    );
    if (!receipt.contractAddress) throw new Error("Deployment receipt omitted the kernel address");
    const registry = await readAddress(receipt.contractAddress, kernelArtifact.abi, "registry");
    const registryKernel = await readAddress(registry, registryArtifact.abi, "kernel");
    if (!isAddressEqual(registryKernel, receipt.contractAddress))
      throw new Error("Registry is bound to a different kernel");
    console.log(
      `Kernel ${receipt.contractAddress}\nRegistry ${registry}\nDeployment hash ${receipt.transactionHash}`,
    );
    return;
  }

  const kernel = await verifiedDeployment(deployedHash as Hash, kernelArtifact.bytecode, "kernel");
  const registry = await readAddress(kernel, kernelArtifact.abi, "registry");
  const registryKernel = await readAddress(registry, registryArtifact.abi, "kernel");
  if (!isAddressEqual(registryKernel, kernel))
    throw new Error("Registry is bound to a different kernel");
  const recipient = getAddress((await loadUnifiedAccount(mnemonic, 1)).evm);
  const ownerAddress = ownerKey.address;
  let asset = await readAsset(FUSD, "fUSD");
  if (tokenHash || asset.ownerBalance < asset.amount) {
    console.log(
      `EVM fUSD balance: ${asset.ownerBalance} base units; proof amount: ${asset.amount}`,
    );
    const testTokenArtifact = await artifact("Phase3TestToken");
    let address: Address;
    if (tokenHash) {
      address = await verifiedDeployment(
        tokenHash as Hash,
        testTokenArtifact.bytecode,
        "test token",
      );
    } else {
      const deployed = await scopedWindow(1, [], () =>
        evmTransaction("BOUNDTEST deployment", testTokenArtifact.bytecode),
      );
      if (!deployed.contractAddress)
        throw new Error("Test token deployment omitted its contract address");
      address = deployed.contractAddress;
      console.log(`Test token deployment hash ${deployed.transactionHash}`);
    }
    asset = await readAsset(address, "BOUNDTEST");
  }
  const { token, symbol, amount, ownerBalance } = asset;
  if (ownerBalance < amount)
    throw new Error(
      `The owner has insufficient ${symbol}; inspect any previous proof payment before retrying`,
    );
  console.log(`Proof asset ${symbol} at ${token.address}`);
  const [recipientBalance, block] = await Promise.all([
    client.readContract({ ...token, functionName: "balanceOf", args: [recipient] }),
    client.getBlock(),
  ]);

  const salt = toHex(randomBytes(32));
  const policyId = derivePolicyId(ownerAddress, salt);
  const startTime = Number(block.timestamp);
  const expiry = startTime + 900;
  const supplier = { id: "bound-test-supplier", recipient, asset: token.address };
  const binding = { recipient: ownerAddress, policyId, nonce: toHex(randomBytes(32)), expiry };
  const agentTask = mode === "agent" ? await prepareRequest(mnemonic) : undefined;
  const policy: PolicyFields = {
    policyId,
    version: 1,
    owner: ownerAddress,
    agentIdentity: ownerAddress,
    recipient,
    asset: token.address,
    target: token.address,
    maxAmount: amount.toString(),
    budget: amount.toString(),
    startTime,
    expiry,
    executionLimit: 1,
    authMode: "pq-required",
    requestCommitment: agentTask?.commitment ?? keccak256(stringToHex("bound-phase3-test-fixture")),
  };
  const policyTuple = {
    ...policy,
    version: 1n,
    maxAmount: amount,
    budget: amount,
    startTime: BigInt(startTime),
    expiry: BigInt(policy.expiry),
    executionLimit: 1n,
    authMode: 1n,
  };
  const intent: IntentFields = {
    kernelAddress: kernel,
    version: 1,
    chainId: chain.cosmosChainId,
    evmChainId: chain.evmChainId,
    policyId,
    policyHash: policyHash(policy),
    requestCommitment: policy.requestCommitment,
    agentAddress: ownerAddress,
    recipient,
    asset: token.address,
    target: token.address,
    amount: amount.toString(),
    nonce: toHex(randomBytes(32)),
    validAfter: startTime,
    validUntil: policy.expiry,
    toolDigest: keccak256(stringToHex("bound-phase3-test-payment")),
  };
  const kernelContract = { address: kernel, abi: kernelArtifact.abi } as const;
  const encodeKernel = (functionName: string, args: readonly unknown[]) =>
    encodeFunctionData({ abi: kernelArtifact.abi, functionName, args });

  function authorize(proposal: IntentFields) {
    const tuple = {
      ...proposal,
      version: 1n,
      cosmosChainHash: keccak256(stringToHex(proposal.chainId)),
      evmChainId: BigInt(proposal.evmChainId),
      amount: BigInt(proposal.amount),
      validAfter: BigInt(proposal.validAfter),
      validUntil: BigInt(proposal.validUntil),
    };
    const signature = signIntent(proposal, {
      address: ownerAddress,
      secretKey: owner.pqc.secretKey,
    });
    return [tuple, signature] as const;
  }

  await scopedWindow(agentTask ? 2 : 3, [token.address, kernel], async () => {
    const created = await evmTransaction(
      "Policy creation",
      encodeKernel("createPolicy", [salt, policyTuple]),
      kernel,
    );
    const creationEvents = parseEventLogs({
      abi: kernelArtifact.abi,
      eventName: "PolicyCreated",
      logs: created.logs.filter(({ address }) => isAddressEqual(address, kernel)),
    });
    if (creationEvents.length !== 1) throw new Error("Expected one PolicyCreated event");
    const state = await client.readContract({
      ...kernelContract,
      functionName: "policyState",
      args: [policyId],
    });
    if (!Array.isArray(state) || state[0] !== intent.policyHash)
      throw new Error("Stored policy hash differs from the TypeScript policy hash");

    const approve = encodeFunctionData({
      abi: erc20Abi,
      functionName: "approve",
      args: [kernel, amount],
    });
    if (agentTask) {
      await evmTransaction(`Exact ${symbol} allowance`, approve, token.address);
      return;
    }

    const cases: [RejectionCode, IntentFields][] = [
      ["RECIPIENT_NOT_ALLOWED", { ...intent, recipient: ownerAddress }],
      ["AMOUNT_LIMIT_EXCEEDED", { ...intent, amount: (amount + 1n).toString() }],
      ["ASSET_NOT_ALLOWED", { ...intent, asset: kernel }],
      ["INTENT_EXPIRED", { ...intent, validUntil: startTime - 1 }],
    ];
    for (const [reason, proposal] of cases) {
      const simulation = await client.simulateContract({
        ...kernelContract,
        account: ownerAddress,
        functionName: "submit",
        args: authorize(proposal),
      });
      const result = simulation.result;
      if (
        !Array.isArray(result) ||
        result[0] !== false ||
        result[1] !== REJECTION_CODES.indexOf(reason) + 1
      ) {
        throw new Error(`Expected live simulation to return ${reason}`);
      }
      console.log(`Live simulation rejected: ${reason}`);
    }

    await evmTransaction(`Exact ${symbol} allowance`, approve, token.address);
    const accepted = await client.simulateContract({
      ...kernelContract,
      account: ownerAddress,
      functionName: "submit",
      args: authorize(intent),
    });
    if (
      !Array.isArray(accepted.result) ||
      accepted.result[0] !== true ||
      accepted.result[1] !== 0
    ) {
      throw new Error("Valid ML-DSA-87 proof did not pass the live simulation");
    }
    const payment = await evmTransaction(
      `${symbol} payment`,
      encodeKernel("submit", accepted.request.args ?? []),
      kernel,
    );
    const executed = parseEventLogs({
      abi: kernelArtifact.abi,
      eventName: "PaymentExecuted",
      logs: payment.logs.filter(({ address }) => isAddressEqual(address, kernel)),
    });
    const anchored = parseEventLogs({
      abi: registryArtifact.abi,
      eventName: "ReceiptAnchored",
      logs: payment.logs.filter(({ address }) => isAddressEqual(address, registry)),
    });
    const newBalance = await client.readContract({
      ...token,
      functionName: "balanceOf",
      args: [recipient],
    });
    if (
      executed.length !== 1 ||
      anchored.length !== 1 ||
      newBalance !== recipientBalance + amount
    ) {
      throw new Error(
        "Could not verify the payment event, receipt anchor, and exact recipient balance change",
      );
    }
    console.log(
      `Verified 1 ${symbol} payment and receipt for policy ${policyId}\nPayment hash ${payment.transactionHash}`,
    );
  });

  if (agentTask) {
    const now = Number((await client.getBlock()).timestamp);
    const proposal = proposePayment(agentTask, policy, kernel, supplier, now);
    if (proposal.status !== "PROPOSED") throw new Error(`Agent refused: ${proposal.reason}`);
    console.log(`Agent intent ${proposal.hash} for policy ${policyId}`);
    const result = await scopedWindow(1, [kernel], () =>
      executeProposal(proposal, {
        mode: "testnet",
        client,
        wallet,
        kernel,
        agent: { address: ownerAddress, secretKey: owner.pqc.secretKey },
      }),
    );
    if (result.status === "REJECTED")
      throw new Error(`Kernel rejected ${result.hash}: ${result.reason}`);
    if (result.status !== "EXECUTED") throw new Error("Expected an executed Diana payment");
    console.log(
      `Phase 6 EVM hash ${result.hash}\nReceipt ID ${result.receiptId}\nBlock ${result.blockNumber}`,
    );
    const newBalance = await client.readContract({
      ...token,
      functionName: "balanceOf",
      args: [recipient],
    });
    if (newBalance !== recipientBalance + amount)
      throw new Error("Unexpected supplier balance change");
    console.log(`Phase 6 verified 1 ${symbol} and its on-chain receipt`);
  }

  async function prepareRequest(proofMnemonic: string) {
    const { keys, card } = await prepareTestnetRecipient(
      proofMnemonic,
      owner,
      chain.endpoints.rest,
      (message) => native(message, "Registered ML-KEM-1024 recipient"),
    );
    const bytes = new TextEncoder().encode(
      JSON.stringify({
        supplierId: supplier.id,
        recipient,
        asset: supplier.asset,
        amount: amount.toString(),
        expiry,
      }),
    );
    try {
      const sealed = await createConfidentialRequest(bytes, binding, card);
      const store = createRequestStore();
      if (store("POST", REQUESTS_PATH, JSON.stringify(sealed)).status !== 201)
        throw new Error("The encrypted request was not stored");
      const stored = store("GET", `${REQUESTS_PATH}/${sealed.commitment}`);
      if (!stored.ok) throw new Error("The encrypted request was not retrieved");
      const encrypted: unknown = await stored.json();
      console.log(`Stored encrypted request ${sealed.commitment}`);
      return { encrypted, binding, keys, commitment: sealed.commitment };
    } finally {
      bytes.fill(0);
    }
  }

  async function readAddress(address: Address, abi: Abi, functionName: string) {
    const value = await client.readContract({ address, abi, functionName });
    if (typeof value !== "string") throw new Error(`Malformed ${functionName} response`);
    return getAddress(value);
  }

  async function verifiedDeployment(hash: Hash, bytecode: Hex, label: string) {
    const [receipt, tx] = await Promise.all([
      client.getTransactionReceipt({ hash }),
      client.getTransaction({ hash }),
    ]);
    if (
      receipt.status !== "success" ||
      !receipt.contractAddress ||
      !isAddressEqual(tx.from, ownerKey.address) ||
      tx.input !== bytecode
    ) {
      throw new Error(
        `Expected a successful deployment of the locally built ${label} by this owner`,
      );
    }
    return receipt.contractAddress;
  }

  async function readAsset(address: Address, expectedSymbol: string) {
    const token = { address, abi: erc20Abi } as const;
    const [symbol, decimals, ownerBalance] = await Promise.all([
      client.readContract({ ...token, functionName: "symbol" }),
      client.readContract({ ...token, functionName: "decimals" }),
      client.readContract({ ...token, functionName: "balanceOf", args: [ownerAddress] }),
    ]);
    if (symbol !== expectedSymbol || decimals > 18)
      throw new Error(`Unexpected Diana ${expectedSymbol} metadata`);
    return { token, symbol, ownerBalance, amount: 10n ** BigInt(decimals) };
  }
}

async function artifact(name: string): Promise<{ abi: Abi; bytecode: Hex }> {
  const path = new URL(`../contracts/out/${name}.sol/${name}.json`, import.meta.url);
  const value: { abi?: Abi; bytecode?: { object?: string } } = JSON.parse(
    await readFile(path, "utf8"),
  );
  if (
    !Array.isArray(value.abi) ||
    !value.bytecode?.object ||
    !/^0x(?:[0-9a-f]{2})+$/i.test(value.bytecode.object)
  ) {
    throw new Error(`Invalid Foundry artifact for ${name}. Run forge build --root contracts.`);
  }
  return { abi: value.abi, bytecode: value.bytecode.object as Hex };
}

main().catch((error: unknown) => {
  console.error(
    "Testnet proof failed:",
    error instanceof Error ? error.message.split("\n")[0] : "unexpected error",
  );
  process.exitCode = 1;
});
