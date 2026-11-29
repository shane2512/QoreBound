/**
 * Live, READ-ONLY integration tests against the real Diana testnet.
 * No keys, no funds, no writes — safe to run anywhere, any time.
 * Run with: pnpm test:live   (skipped by `pnpm test` and in CI)
 */
import { beforeAll, describe, expect, it } from "vitest";
import {
  assertRequiredFeatures,
  connectChain,
  fetchCosmosChainId,
  fetchEvmChainId,
  probeAccount,
  readPqKeyStatus,
} from "../../packages/chain-client/src/index.js";
import { TESTNET_ENDPOINTS } from "../../packages/config/src/index.js";

let state: Awaited<ReturnType<typeof connectChain>>;
let probe: Awaited<ReturnType<typeof probeAccount>>;

beforeAll(async () => {
  state = await connectChain(TESTNET_ENDPOINTS);
  probe = await probeAccount();
}, 30000);

describe("live Diana testnet (read-only)", () => {
  it("reports the supported chain identity on both lanes", async () => {
    expect(state.evmChainId).toBe(9800);
    expect(state.cosmosChainId).toBe("qorechain-diana");
    expect(await fetchEvmChainId(TESTNET_ENDPOINTS.evmRpc)).toBe(9800);
    expect(await fetchCosmosChainId(TESTNET_ENDPOINTS.rest)).toBe("qorechain-diana");
  }, 30000);

  it("has a live chain (recent block height)", async () => {
    expect(state.latestHeight).toBeGreaterThan(1_000_000n);
  }, 30000);

  it("has every protocol feature the security model requires enabled", () => {
    expect(() => assertRequiredFeatures(state)).not.toThrow();
    for (const name of ["pqc-sign-bytes-v2", "evm-pqc-authorisation-window", "pqc-kem-registry"]) {
      expect(state.protocolFeatures.find((f) => f.name === name)?.enabled, `feature ${name}`).toBe(
        true,
      );
    }
  }, 30000);

  it("serves the PQ key registry route (unregistered address answers found:false)", async () => {
    const status = await readPqKeyStatus(TESTNET_ENDPOINTS.rest, probe.cosmos);
    // The probe account is derived from a dedicated public test mnemonic that
    // is never funded and never registered; the route must answer honestly.
    expect(status.registered).toBe(false);
  }, 30000);
});
