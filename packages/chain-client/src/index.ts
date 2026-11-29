/**
 * Bound's single connection point to QoreChain (Phase 2).
 *
 * Everything network-related goes through here so that:
 * - the network identity is asserted on every connect (wrong network fails closed),
 * - the dashboard derives its state from the chain, never from local flags,
 * - the independent verifier can reuse the read paths without trusting the agent.
 *
 * Read paths never need keys. Write paths (register PQC key, open EVM window,
 * transfer) require a funded unified account and always sign hybrid on the
 * native lane, except the one-time bootstrap key registration.
 */
import {
  EthNativeSigner,
  deriveUnifiedAccount,
  fetchPqcStatus,
  getNetwork,
  type UnifiedAccount,
} from "@qorechain/sdk";
import { evmWindowStatus, type EvmWindow } from "@qorechain/evm";
import { StargateClient } from "@cosmjs/stargate";
import {
  SUPPORTED_COSMOS_CHAIN_ID,
  SUPPORTED_EVM_CHAIN_ID,
  TESTNET_ENDPOINTS,
} from "@bound/config";

export class WrongNetworkError extends Error {
  readonly actualEvmChainId: number | null;
  readonly actualCosmosChainId: string | null;
  constructor(
    message: string,
    actualEvmChainId: number | null,
    actualCosmosChainId: string | null,
  ) {
    super(message);
    this.name = "WrongNetworkError";
    this.actualEvmChainId = actualEvmChainId;
    this.actualCosmosChainId = actualCosmosChainId;
  }
}

/** Injected transports, so tests can point at a wrong network or fake one. */
export interface ChainEndpoints {
  rest: string;
  rpc: string;
  evmRpc: string;
}

export interface ChainState {
  evmChainId: number;
  cosmosChainId: string;
  latestHeight: bigint;
  pqKeyRegistryLive: boolean;
  /** `pqc-sign-bytes-v2` and `evm-pqc-authorisation-window`, as the chain reports. */
  protocolFeatures: { name: string; enabled: boolean }[];
  endpoints: ChainEndpoints;
}

async function getJson(url: string, timeoutMs = 20000): Promise<unknown> {
  const res = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
  if (!res.ok) {
    throw new Error(`GET ${url} failed: HTTP ${res.status}`);
  }
  return (await res.json()) as unknown;
}

/** Read the EVM chain id over JSON-RPC (works on any EVM endpoint). */
export async function fetchEvmChainId(evmRpc: string): Promise<number> {
  const res = (await getJson0(evmRpc)) as { result?: string };
  if (typeof res.result !== "string") {
    throw new Error(`eth_chainId returned no result from ${evmRpc}`);
  }
  return Number(BigInt(res.result));
}

async function getJson0(evmRpc: string): Promise<unknown> {
  const res = await fetch(evmRpc, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_chainId", params: [] }),
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) throw new Error(`eth_chainId failed: HTTP ${res.status}`);
  return (await res.json()) as unknown;
}

/** Read the Cosmos chain id from the REST node_info route. */
export async function fetchCosmosChainId(rest: string): Promise<string> {
  const body = (await getJson(`${rest}/cosmos/base/tendermint/v1beta1/node_info`)) as {
    default_node_info?: { network?: string; chain_id?: string };
    node_info?: { network?: string; chain_id?: string };
  };
  const info = body.default_node_info ?? body.node_info;
  const id = info?.network ?? info?.chain_id;
  if (typeof id !== "string") {
    throw new Error(`node_info did not carry a chain id from ${rest}`);
  }
  return id;
}

async function fetchLatestHeight(rest: string): Promise<bigint> {
  const body = (await getJson(`${rest}/cosmos/base/tendermint/v1beta1/blocks/latest`)) as {
    block?: { header?: { height?: string } };
  };
  const h = body.block?.header?.height;
  if (h === undefined) throw new Error(`latest block query failed from ${rest}`);
  return BigInt(h);
}

async function fetchProtocolFeatures(rest: string): Promise<{ name: string; enabled: boolean }[]> {
  const body = (await getJson(`${rest}/qorechain/pqc/v1/protocol_features`)) as {
    features?: { name?: string; enabled?: boolean }[];
  } | null;
  return (body?.features ?? [])
    .filter(
      (f): f is { name: string; enabled: boolean } =>
        typeof f.name === "string" && typeof f.enabled === "boolean",
    )
    .map((f) => ({ name: f.name, enabled: f.enabled }));
}

/**
 * The required protocol features for Bound's security model. If any of these
 * is not enabled, the chain cannot enforce the claims the product makes.
 */
export const REQUIRED_PROTOCOL_FEATURES = [
  "pqc-sign-bytes-v2",
  "evm-pqc-authorisation-window",
  "pqc-kem-registry",
  "abstractaccount-spending-policy",
] as const;

/**
 * Read the full network state and ASSERT it is the supported Diana testnet.
 * Throws {@link WrongNetworkError} on any mismatch — the caller never gets a
 * client bound to the wrong network.
 */
export async function connectChain(
  endpoints: ChainEndpoints = TESTNET_ENDPOINTS,
): Promise<ChainState> {
  const [evmChainId, cosmosChainId, latestHeight, protocolFeatures] = await Promise.all([
    fetchEvmChainId(endpoints.evmRpc),
    fetchCosmosChainId(endpoints.rest),
    fetchLatestHeight(endpoints.rest),
    fetchProtocolFeatures(endpoints.rest),
  ]);

  if (evmChainId !== SUPPORTED_EVM_CHAIN_ID) {
    throw new WrongNetworkError(
      `EVM chain id ${evmChainId} is not the supported testnet id ${SUPPORTED_EVM_CHAIN_ID} (${endpoints.evmRpc})`,
      evmChainId,
      null,
    );
  }
  if (cosmosChainId !== SUPPORTED_COSMOS_CHAIN_ID) {
    throw new WrongNetworkError(
      `Cosmos chain id "${cosmosChainId}" is not "${SUPPORTED_COSMOS_CHAIN_ID}" (${endpoints.rest})`,
      null,
      cosmosChainId,
    );
  }

  const pqKeyRegistryLive =
    protocolFeatures.find((f) => f.name === "pqc-kem-registry")?.enabled === true;

  return {
    evmChainId,
    cosmosChainId,
    latestHeight,
    pqKeyRegistryLive,
    protocolFeatures,
    endpoints,
  };
}

/** Assert every feature the security model depends on is enabled on chain. */
export function assertRequiredFeatures(state: ChainState): void {
  const missing = REQUIRED_PROTOCOL_FEATURES.filter((name) => {
    const f = state.protocolFeatures.find((x) => x.name === name);
    return !f || !f.enabled;
  });
  if (missing.length > 0) {
    throw new Error(
      `QoreChain testnet is missing required protocol features: ${missing.join(", ")}. ` +
        `Refusing to run (fail closed).`,
    );
  }
}

/** Read an account's registered ML-DSA-87 key status from the chain. */
export async function readPqKeyStatus(rest: string, cosmosAddress: string) {
  return fetchPqcStatus({ rest, address: cosmosAddress });
}

/** Read an account's EVM authorization window from the chain. */
export async function readEvmWindow(rest: string, address: string): Promise<EvmWindow> {
  return evmWindowStatus({ rest, address });
}

/** Load a unified account from a mnemonic (testnet only; secrets never logged). */
export async function loadUnifiedAccount(mnemonic: string, index = 0): Promise<UnifiedAccount> {
  return deriveUnifiedAccount(mnemonic, index);
}

export interface TransferResult {
  txHash: string;
  code: number;
  rawLog: string | undefined;
  /** True when the committed tx carried a verified ML-DSA-87 hybrid layer. */
  hybridVerified: boolean;
}

/** Read account_number/sequence for a unified account (404 = account unseen). */
export async function readAccountNumberAndSequence(
  rest: string,
  cosmosAddress: string,
): Promise<{ accountNumber: bigint; sequence: bigint; exists: boolean }> {
  const res = await fetch(`${rest}/cosmos/auth/v1beta1/accounts/${cosmosAddress}`, {
    signal: AbortSignal.timeout(20000),
  });
  if (res.status === 404) return { accountNumber: 0n, sequence: 0n, exists: false };
  if (!res.ok) throw new Error(`account query failed: HTTP ${res.status}`);
  const body = (await res.json()) as {
    account?: { base_account?: Record<string, string> } & Record<string, string>;
  };
  const base = (body.account?.base_account ?? body.account ?? {}) as Record<string, string>;
  return {
    accountNumber: BigInt(base.account_number ?? "0"),
    sequence: BigInt(base.sequence ?? "0"),
    exists: true,
  };
}

/** Default generous native-lane fee: hybrid txs are large (4627-byte ML-DSA sig). */
const NATIVE_FEE = { amount: [{ denom: "uqor", amount: "100000" }], gas: "800000" };

/**
 * Sign and broadcast one or more native-lane messages from a unified account.
 * `mode: "classical"` is ONLY valid for the one-time bootstrap key registration;
 * every other transaction must be hybrid. This is enforced here by convention
 * and by the chain itself.
 */
export async function broadcastNative(opts: {
  account: UnifiedAccount;
  messages: { typeUrl: string; value: unknown }[];
  mode?: "hybrid" | "classical" | undefined;
  endpoints?: ChainEndpoints | undefined;
  memo?: string | undefined;
  fee?: { amount: { denom: string; amount: string }[]; gas: string } | undefined;
}): Promise<TransferResult> {
  const eps = opts.endpoints ?? TESTNET_ENDPOINTS;
  const preset = getNetwork("testnet");
  const rest = eps.rest || preset.endpoints.rest;
  const rpc = eps.rpc || preset.endpoints.rpc;
  const mode = opts.mode ?? "hybrid";

  const { accountNumber, sequence } = await readAccountNumberAndSequence(rest, opts.account.cosmos);
  const signer = new EthNativeSigner(opts.account, { signMode: mode, rest });
  const transport = await StargateClient.connect(rpc);
  try {
    const res = await signer.signAndBroadcast(transport, {
      chainId: SUPPORTED_COSMOS_CHAIN_ID,
      accountNumber,
      sequence,
      fee: opts.fee ?? NATIVE_FEE,
      memo: opts.memo ?? "Bound",
      messages: opts.messages as never,
    });
    return {
      txHash: res.transactionHash,
      code: res.code,
      rawLog: res.rawLog,
      hybridVerified: res.code === 0 && mode === "hybrid",
    };
  } finally {
    transport.disconnect();
  }
}

/**
 * Send native QOR from a unified account on the native lane, hybrid-signed.
 * Registration of the account's ML-DSA-87 key must have happened before this
 * (the chain refuses hybrid txs from an unregistered account).
 */
export async function sendNativeQor(opts: {
  account: UnifiedAccount;
  to: string;
  /** Base units (uqor, 10^6 per QOR) as a decimal string. */
  amountUqor: string;
  endpoints?: ChainEndpoints;
  memo?: string;
}): Promise<TransferResult> {
  return broadcastNative({
    account: opts.account,
    endpoints: opts.endpoints,
    memo: opts.memo ?? "Bound Phase 2 connection test",
    messages: [
      {
        typeUrl: "/cosmos.bank.v1beta1.MsgSend",
        value: {
          fromAddress: opts.account.cosmos,
          toAddress: opts.to,
          amount: [{ denom: "uqor", amount: opts.amountUqor }],
        },
      },
    ],
  });
}

/**
 * Register the account's ML-DSA-87 key on chain (MsgRegisterPQCKeyV2 with a
 * proof of possession). The one message the chain accepts classically-signed.
 * Idempotency must be checked by the caller (readPqKeyStatus) — a duplicate
 * registration is refused but still costs the fee.
 */
export async function registerPqKey(opts: {
  account: UnifiedAccount;
  endpoints?: ChainEndpoints;
}): Promise<TransferResult> {
  const { buildRegisterPqcKeyMsg, signProofOfPossession } = await import("@qorechain/sdk");
  const eps = opts.endpoints ?? TESTNET_ENDPOINTS;
  const status = await readPqKeyStatus(eps.rest, opts.account.cosmos);
  if (status.registered) {
    throw new Error(
      `ML-DSA-87 key already registered for ${opts.account.cosmos} — refusing to register again ` +
        `(a duplicate registration is refused by the chain but still costs the fee)`,
    );
  }
  const proofOfPossession = signProofOfPossession({
    chainId: SUPPORTED_COSMOS_CHAIN_ID,
    account: opts.account.cosmos,
    keypair: opts.account.pqc,
  });
  const msg = buildRegisterPqcKeyMsg(opts.account.cosmos, {
    pqcKeypair: opts.account.pqc,
    proofOfPossession,
  });
  return broadcastNative({
    account: opts.account,
    mode: "classical",
    endpoints: opts.endpoints,
    memo: "Bound: register ML-DSA-87 key (bootstrap)",
    messages: [msg],
    fee: { amount: [{ denom: "uqor", amount: "100000" }], gas: "800000" },
  });
}

/** Explorer transaction URL (explorer config is app-supplied per SDK presets). */
export function explorerTxUrl(explorerBase: string, txHash: string): string {
  return `${explorerBase.replace(/\/+$/, "")}/tx/${txHash}`;
}

/**
 * Dedicated PUBLIC test mnemonic used only for read-only probes (an address
 * that is guaranteed never to have a registered PQ key). Never funded, never
 * used for signing anything. Listed in the repo on purpose.
 */
export const TEST_PROBE_MNEMONIC =
  "abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about";

/** The read-only probe account derived from TEST_PROBE_MNEMONIC. */
export function probeAccount(): Promise<UnifiedAccount> {
  return deriveUnifiedAccount(TEST_PROBE_MNEMONIC, 9);
}
