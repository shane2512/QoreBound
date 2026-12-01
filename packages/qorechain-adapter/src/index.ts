import {
  AlgorithmDilithium5,
  buildRegisterPqcKeyMsg,
  clearPqcStatusCache,
  deriveUnifiedAccount,
  EthNativeSigner,
  fetchPqcStatus,
  generateMnemonic,
  isRegisteredPqcKey,
  openEvmWindowMsg,
  signProofOfPossession,
  validateMnemonic,
  type UnifiedAccount,
} from "@qorechain/sdk";
import { SUPPORTED_COSMOS_CHAIN_ID, TESTNET_ENDPOINTS } from "../../config/src/index.js";
import type { NativeAction } from "../../shared-types/src/vault-messages.js";
import { decodeManualSend, feeUqor } from "../../transaction-decoder/src/index.js";

const chainId = SUPPORTED_COSMOS_CHAIN_ID;

export async function createOrImport(phrase?: string) {
  const mnemonic =
    phrase === undefined ? generateMnemonic(128) : phrase.trim().split(/\s+/).join(" ");
  if (!validateMnemonic(mnemonic)) throw new Error("Invalid recovery phrase.");
  const account = await deriveUnifiedAccount(mnemonic);
  return { mnemonic, account };
}

async function read<T>(
  rest: string,
  path: string,
  init?: RequestInit,
  allowMissing = false,
): Promise<T | undefined> {
  const response = await fetch(rest + path, { ...init, signal: AbortSignal.timeout(15_000) });
  if (allowMissing && response.status === 404) return undefined;
  if (!response.ok) throw new Error("Diana could not complete the request.");
  return (await response.json()) as T;
}

export async function assertDiana(rest: string = TESTNET_ENDPOINTS.rest) {
  const body = await read<{
    default_node_info?: { network?: string };
    node_info?: { network?: string };
  }>(rest, "/cosmos/base/tendermint/v1beta1/node_info");
  if ((body?.default_node_info ?? body?.node_info)?.network !== chainId)
    throw new Error("The node did not confirm the Diana test network.");
}

async function balance(address: string, rest: string) {
  const result = await read<{ balances?: { amount: string; denom: string }[] }>(
    rest,
    "/cosmos/bank/v1beta1/balances/" + address,
  );
  if (!Array.isArray(result?.balances)) throw new Error("Diana did not return a balance.");
  const value = result.balances.find(({ denom }) => denom === "uqor")?.amount ?? "0";
  if (!/^\d+$/.test(value)) throw new Error("Diana returned an invalid balance.");
  return value;
}

async function pqState(account: UnifiedAccount, rest: string) {
  clearPqcStatusCache();
  const status = await fetchPqcStatus({
    rest,
    address: account.cosmos,
    fetch: (input, init) => fetch(input, { ...init, signal: AbortSignal.timeout(15_000) }),
  });
  if (!status.registered) return "not-enrolled" as const;
  if (
    status.algorithmId !== AlgorithmDilithium5 ||
    status.possessionProven !== true ||
    isRegisteredPqcKey(status, account.pqc.publicKey) !== true
  )
    return "key-mismatch" as const;
  return "verified" as const;
}

export async function readWallet(account: UnifiedAccount, rest: string = TESTNET_ENDPOINTS.rest) {
  await assertDiana(rest);
  const [balanceUqor, pq] = await Promise.all([
    balance(account.cosmos, rest),
    pqState(account, rest),
  ]);
  return { balanceUqor, pq };
}

export async function prepareNativeTransaction(
  account: UnifiedAccount,
  action: NativeAction,
  beforeSign?: () => Promise<void>,
  rest: string = TESTNET_ENDPOINTS.rest,
) {
  const send = action.kind === "send" ? decodeManualSend(action, account.cosmos) : undefined;
  const message =
    send?.message ??
    buildRegisterPqcKeyMsg(account.cosmos, {
      pqcKeypair: account.pqc,
      proofOfPossession: signProofOfPossession({
        chainId,
        account: account.cosmos,
        keypair: account.pqc,
      }),
    });
  return prepareNativeMessage(
    account,
    message,
    action.kind === "register",
    send?.amountUqor ?? "0",
    beforeSign,
    rest,
  );
}

export function prepareKernelWindow(
  account: UnifiedAccount,
  target: `0x${string}`,
  blocks: number,
  capUqor: bigint,
  assertActive: () => void,
) {
  const message = openEvmWindowMsg({
    sender: account.cosmos,
    blocks,
    maxTxs: 1,
    maxValue: capUqor,
    allowedTargets: [target],
  });
  return prepareNativeMessage(account, message, false, capUqor.toString(), async () =>
    assertActive(),
  );
}

async function prepareNativeMessage(
  account: UnifiedAccount,
  message: { typeUrl: string; value: unknown },
  register: boolean,
  amountUqor: string,
  beforeSign?: () => Promise<void>,
  rest: string = TESTNET_ENDPOINTS.rest,
) {
  const live = await readWallet(account, rest);
  const allowed = register ? live.pq === "not-enrolled" : live.pq === "verified";
  if (!allowed)
    throw new Error("The wallet's post-quantum registration does not match this action.");
  if (BigInt(live.balanceUqor) < BigInt(feeUqor) + BigInt(amountUqor))
    throw new Error("Not enough test QOR for the amount and fee.");
  const result = await read<{
    account?: { base_account?: Record<string, string> } & Record<string, string>;
  }>(rest, "/cosmos/auth/v1beta1/accounts/" + account.cosmos);
  const base = result?.account?.base_account ?? result?.account;
  if (
    !base ||
    base.address !== account.cosmos ||
    !/^\d+$/.test(base.account_number ?? "") ||
    !/^\d+$/.test(base.sequence ?? "")
  )
    throw new Error("Diana did not return this wallet's account and sequence.");
  const accountNumber = BigInt(base.account_number!);
  const sequence = BigInt(base.sequence!);
  const signer = new EthNativeSigner(account, {
    rest,
    signMode: register ? "classical" : "hybrid",
    fetch: (input, init) => fetch(input, { ...init, signal: AbortSignal.timeout(15_000) }),
  });
  if (!register && (await signer.resolveSignBytesVersion(chainId, true)) !== "v2")
    throw new Error("Diana's required hybrid signing mode could not be verified.");
  await beforeSign?.();
  const { txRawBytes } = signer.sign({
    chainId,
    accountNumber,
    sequence,
    ...(!register ? { signBytesVersion: "v2" as const } : {}),
    fee: { amount: [{ denom: "uqor", amount: feeUqor }], gas: "800000" },
    messages: [message],
  });
  const digest = await crypto.subtle.digest("SHA-256", new Uint8Array(txRawBytes));
  const hash = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase();
  return { hash, bytes: txRawBytes };
}

export async function broadcast(
  bytes: Uint8Array,
  hash: string,
  assertActive: () => void,
  rest: string = TESTNET_ENDPOINTS.rest,
) {
  const tx = btoa(String.fromCharCode(...bytes));
  assertActive();
  const result = await read<{ tx_response?: { txhash?: string; code?: number } }>(
    rest,
    "/cosmos/tx/v1beta1/txs",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tx_bytes: tx, mode: "BROADCAST_MODE_SYNC" }),
    },
  );
  const response = result?.tx_response;
  if (response?.txhash?.toUpperCase() !== hash || typeof response.code !== "number")
    return "unknown" as const;
  return response.code === 0 ? ("pending" as const) : ("rejected" as const);
}

export async function readReceipt(
  hash: string,
  kind: NativeAction["kind"],
  rest: string = TESTNET_ENDPOINTS.rest,
) {
  if (!/^[0-9A-F]{64}$/.test(hash)) throw new Error("Invalid transaction hash.");
  await assertDiana(rest);
  const result = await read<{
    tx_response?: {
      code?: number;
      height?: string;
      txhash?: string;
      events?: { type: string; attributes?: { key: string; value: string }[] }[];
    };
  }>(rest, "/cosmos/tx/v1beta1/txs/" + hash, undefined, true);
  if (!result) return { status: "pending" as const };
  const tx = result.tx_response;
  if (
    tx?.txhash?.toUpperCase() !== hash ||
    typeof tx.height !== "string" ||
    !/^[1-9]\d*$/.test(tx.height) ||
    typeof tx.code !== "number"
  )
    throw new Error("Diana returned incomplete receipt evidence.");
  if (tx.code !== 0) return { status: "rejected" as const, height: tx.height };
  if (
    kind === "send" &&
    !tx.events?.some(
      (event) =>
        event.type === "pqc_hybrid_verify" &&
        event.attributes?.some(({ key, value }) => key === "status" && value === "verified"),
    )
  )
    return { status: "incomplete" as const, height: tx.height };
  return { status: "confirmed" as const, height: tx.height };
}
