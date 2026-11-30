import { randomBytes } from "node:crypto";
import { writeFile } from "node:fs/promises";
import {
  createPublicClient,
  encodeFunctionData,
  erc20Abi,
  getAddress,
  http,
  keccak256,
  parseUnits,
  stringToHex,
  toHex,
} from "viem";
import { loadEnv, SUPPORTED_EVM_CHAIN_ID } from "../packages/config/src/index.js";
import {
  broadcastNative,
  connectChain,
  loadUnifiedAccount,
  readPqKeyStatus,
} from "../packages/chain-client/src/index.js";
import { prepareTestnetRecipient } from "../packages/crypto-adapter/src/testnet-recipient.js";
import { signIntent } from "../packages/crypto-adapter/src/index.js";
import { derivePolicyId, type PolicyFields } from "../packages/policy-types/src/index.js";
import { kernelAbi } from "../packages/policy-types/src/kernel-abi.js";
import { createConfidentialRequest } from "../apps/dashboard/confidential-client.js";
import { proposePayment } from "../apps/agent-runtime/runtime.js";
import { LIVE_ASSET, LIVE_KERNEL, parsePaymentFile } from "../apps/dashboard/live-payment.js";

async function main() {
  const [wallet, payee, amountText, capText, output, extra] = process.argv.slice(2);
  if (!wallet || !payee || !amountText || !capText || !output || extra)
    throw new Error(
      "Usage: npm run payment:prepare -- <owner> <recipient> <amount-fUSD> <cap-fUSD> <new-output.json>",
    );
  const owner = getAddress(wallet);
  const recipient = getAddress(payee);
  if (owner === recipient || /^0x0{40}$/i.test(recipient))
    throw new Error("Choose a distinct nonzero recipient.");
  const env = loadEnv();
  if (!env.ownerMnemonic)
    throw new Error("Configure the agent's Diana mnemonic in the CLI's ignored .env file.");
  const chain = await connectChain(env);
  const client = createPublicClient({ transport: http(chain.endpoints.evmRpc) });
  if ((await client.getChainId()) !== SUPPORTED_EVM_CHAIN_ID) throw new Error("Expected Diana.");
  const decimals = await client.readContract({
    address: LIVE_ASSET,
    abi: erc20Abi,
    functionName: "decimals",
  });
  function convert(value: string) {
    if (!/^\d{1,24}(\.\d{1,24})?$/.test(value) || (value.split(".")[1]?.length ?? 0) > decimals)
      throw new Error("Provide fUSD amounts without rounding.");
    return parseUnits(value, decimals);
  }
  const amount = convert(amountText);
  const cap = convert(capText);
  if (amount <= 0n || amount > cap)
    throw new Error("The amount must be positive and within the cap.");
  const account = await loadUnifiedAccount(env.ownerMnemonic);
  const agentIdentity = getAddress(account.evm);
  const keyStatus = await readPqKeyStatus(chain.endpoints.rest, account.cosmos);
  if (!keyStatus.registered)
    throw new Error("Register the funded Diana agent's ML-DSA key before preparing the bill.");
  const { keys, card } = await prepareTestnetRecipient(
    env.ownerMnemonic,
    account,
    chain.endpoints.rest,
    async (message) => {
      const result = await broadcastNative({
        account,
        endpoints: chain.endpoints,
        messages: [message],
      });
      if (result.code !== 0) throw new Error("Diana did not register the agent's encryption key.");
      console.log("Registered agent encryption key: " + result.txHash);
    },
  );

  const startTime = Number((await client.getBlock()).timestamp);
  const expiry = startTime + 3600;
  const salt = toHex(randomBytes(32));
  const policyId = derivePolicyId(owner, salt);
  const binding = { recipient: agentIdentity, policyId, nonce: toHex(randomBytes(32)), expiry };
  const supplier = { id: "bound-invoice-recipient", recipient, asset: LIVE_ASSET };
  const bytes = new TextEncoder().encode(
    JSON.stringify({
      supplierId: supplier.id,
      recipient,
      asset: LIVE_ASSET,
      amount: amount.toString(),
      expiry,
    }),
  );
  const encrypted = await createConfidentialRequest(bytes, binding, card).finally(() =>
    bytes.fill(0),
  );
  const policy: PolicyFields = {
    policyId,
    version: 1,
    owner,
    agentIdentity,
    recipient,
    asset: LIVE_ASSET,
    target: LIVE_ASSET,
    maxAmount: cap.toString(),
    budget: cap.toString(),
    startTime,
    expiry,
    executionLimit: 1,
    authMode: "pq-required",
    requestCommitment: encrypted.commitment,
  };
  const proposal = proposePayment(
    { encrypted, binding, keys },
    policy,
    LIVE_KERNEL,
    supplier,
    startTime,
  );
  if (proposal.status !== "PROPOSED")
    throw new Error("The agent failed to prepare a policy-compliant payment.");
  const intent = proposal.intent;
  const signature = signIntent(intent, {
    address: agentIdentity,
    secretKey: account.pqc.secretKey,
  });
  const submission = encodeFunctionData({
    abi: kernelAbi,
    functionName: "submit",
    args: [
      {
        ...intent,
        version: 1n,
        cosmosChainHash: keccak256(stringToHex(intent.chainId)),
        evmChainId: BigInt(intent.evmChainId),
        amount,
        validAfter: BigInt(intent.validAfter),
        validUntil: BigInt(intent.validUntil),
      },
      signature,
    ],
  });
  const file = { salt, policy, encrypted, submission };
  parsePaymentFile(file);
  await writeFile(output, JSON.stringify(file, null, 2) + "\n", { flag: "wx", mode: 0o600 });
  console.log("Saved sealed Bound payment file. Open it with the same owner wallet in Bound.");
}

main().catch(() => {
  // Narrow errors are reported without dumping SDK objects that could contain key material.
  console.error(
    "Payment preparation failed. Check arguments, Diana access, and registered testnet agent keys.",
  );
  process.exitCode = 1;
});
