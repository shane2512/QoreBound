/**
 * Environment validation. Fails clearly when configuration is missing or
 * contradictory — never guesses, never falls back to another network.
 * The only supported network is the Diana testnet (per docs/spec and the
 * secret-handling policy: mainnet is out of scope for this project).
 */

export class ConfigError extends Error {
  readonly missing: string[];
  readonly invalid: string[];
  constructor(missing: string[], invalid: string[]) {
    const parts: string[] = [];
    if (missing.length > 0) parts.push(`missing environment variables: ${missing.join(", ")}`);
    if (invalid.length > 0) parts.push(`invalid environment variables: ${invalid.join(", ")}`);
    super(
      `${parts.join("; ")}. Copy .env.example to .env, fill in the values, and never commit .env ` +
        `(see docs/SECRET_HANDLING.md).`,
    );
    this.name = "ConfigError";
    this.missing = missing;
    this.invalid = invalid;
  }
}

/** The only EVM chain id Bound supports for execution: QoreChain Diana testnet. */
export const SUPPORTED_EVM_CHAIN_ID = 9800;
/** The only Cosmos chain id Bound supports for execution. */
export const SUPPORTED_COSMOS_CHAIN_ID = "qorechain-diana";

/** Official public endpoints (from @qorechain/sdk presets / docs, live-verified Phase 0). */
export const TESTNET_ENDPOINTS = {
  rest: "https://api-testnet.qore.host",
  rpc: "https://rpc-testnet.qore.host",
  evmRpc: "https://evm-testnet.qore.host",
  evmWs: "wss://evm-ws-testnet.qore.host",
  explorer: "https://explore.qore.network",
  faucet: "https://dashboard.qorechain.io/faucet",
} as const;

export interface BoundEnv {
  network: "testnet";
  rest: string;
  rpc: string;
  evmRpc: string;
  explorer: string;
  faucet: string;
  ownerMnemonic: string | undefined;
  ownerPrivateKey: string | undefined;
  ownerPqcRecoveryCode: string | undefined;
  agentGasMnemonic: string | undefined;
}

function isMnemonicLike(v: string): boolean {
  // BIP-39 English: 12/15/18/21/24 words. Deliberately loose: we validate
  // checksum with the SDK at wallet-load time, not here.
  const words = v.trim().split(/\s+/);
  return words.length >= 12 && words.length <= 24 && words.every((w) => /^[a-z]+$/.test(w));
}

/**
 * Read and validate Bound configuration from an env-like record.
 * Throws {@link ConfigError} listing every missing/invalid variable at once.
 *
 * Secrets are read but never returned in messages or logs beyond a boolean
 * "present" hint.
 */
export function loadEnv(env: Record<string, string | undefined> = process.env): BoundEnv {
  const missing: string[] = [];
  const invalid: string[] = [];

  const network = (env.QORE_NETWORK ?? "").trim().toLowerCase();
  if (!network) {
    missing.push("QORE_NETWORK");
  } else if (network !== "testnet") {
    invalid.push(`QORE_NETWORK=${network} (only "testnet" is supported)`);
  }

  const ownerMnemonic = env.QORE_OWNER_MNEMONIC?.trim() || undefined;
  const ownerPrivateKey = env.QORE_OWNER_PRIVATE_KEY?.trim() || undefined;
  const ownerPqcRecoveryCode = env.QORE_OWNER_PQC_RECOVERY_CODE?.trim() || undefined;
  const agentGasMnemonic = env.QORE_AGENT_GAS_MNEMONIC?.trim() || undefined;

  if (!ownerMnemonic && !ownerPrivateKey) {
    missing.push("QORE_OWNER_MNEMONIC (or QORE_OWNER_PRIVATE_KEY + QORE_OWNER_PQC_RECOVERY_CODE)");
  }
  if (ownerPrivateKey && !ownerMnemonic && !ownerPqcRecoveryCode) {
    missing.push("QORE_OWNER_PQC_RECOVERY_CODE (required when using QORE_OWNER_PRIVATE_KEY)");
  }
  if (ownerMnemonic && !isMnemonicLike(ownerMnemonic)) {
    invalid.push("QORE_OWNER_MNEMONIC (expected 12–24 lowercase BIP-39 words)");
  }
  if (agentGasMnemonic && !isMnemonicLike(agentGasMnemonic)) {
    invalid.push("QORE_AGENT_GAS_MNEMONIC (expected 12–24 lowercase BIP-39 words)");
  }

  if (missing.length > 0 || invalid.length > 0) {
    throw new ConfigError(missing, invalid);
  }

  const ovr = (v: string | undefined, fallback: string): string =>
    v?.trim() ? v.trim() : fallback;
  return {
    network: "testnet",
    rest: ovr(env.QORE_REST_URL, TESTNET_ENDPOINTS.rest),
    rpc: ovr(env.QORE_RPC_URL, TESTNET_ENDPOINTS.rpc),
    evmRpc: ovr(env.QORE_EVM_RPC_URL, TESTNET_ENDPOINTS.evmRpc),
    explorer: ovr(env.QORE_EXPLORER_URL, TESTNET_ENDPOINTS.explorer),
    faucet: ovr(env.QORE_FAUCET_URL, TESTNET_ENDPOINTS.faucet),
    ownerMnemonic,
    ownerPrivateKey,
    ownerPqcRecoveryCode,
    agentGasMnemonic,
  };
}
