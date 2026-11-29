import { afterEach, describe, expect, it, vi } from "vitest";
import {
  connectChain,
  fetchEvmChainId,
  fetchCosmosChainId,
  WrongNetworkError,
} from "../src/index.js";

/**
 * Offline tests use HTTP response fixtures at the fetch boundary. The real
 * chain is exercised by the read-only tests in tests/integration.
 */
const ENDPOINTS = {
  rest: "https://rest.example",
  rpc: "https://rpc.example",
  evmRpc: "https://evm.example",
};
afterEach(() => vi.unstubAllGlobals());

const restRoutes: Record<string, unknown> = {
  "/cosmos/base/tendermint/v1beta1/node_info": {
    default_node_info: { network: "qorechain-diana", chain_id: "qorechain-diana" },
  },
  "/cosmos/base/tendermint/v1beta1/blocks/latest": {
    block: { header: { height: "10967000" } },
  },
  "/qorechain/pqc/v1/protocol_features": {
    features: [
      { name: "pqc-sign-bytes-v2", enabled: true },
      { name: "evm-pqc-authorisation-window", enabled: true },
      { name: "pqc-kem-registry", enabled: true },
      { name: "abstractaccount-spending-policy", enabled: true },
    ],
  },
};

const EVM_OK = { jsonrpc: "2.0", id: 1, result: "0x2648" }; // 9800
const EVM_WRONG = { jsonrpc: "2.0", id: 1, result: "0x1" }; // 1 (Ethereum)

function stubLanes(evmBody: unknown, rest: Record<string, unknown> = restRoutes) {
  const transport = vi.fn(async (url: string, init?: RequestInit) => {
    if (url === ENDPOINTS.evmRpc && init?.method === "POST") {
      expect(JSON.parse(String(init.body))).toEqual({
        jsonrpc: "2.0",
        id: 1,
        method: "eth_chainId",
        params: [],
      });
      return Response.json(evmBody);
    }
    const route = new URL(url);
    if (route.origin === ENDPOINTS.rest && route.pathname in rest) {
      return Response.json(rest[route.pathname]);
    }
    return Response.json({ error: "not found" }, { status: 404 });
  });
  vi.stubGlobal("fetch", transport);
}

describe("connectChain (offline, HTTP fixtures)", () => {
  it("accepts the supported Diana testnet on both lanes", async () => {
    stubLanes(EVM_OK);
    const state = await connectChain(ENDPOINTS);
    expect(state.evmChainId).toBe(9800);
    expect(state.cosmosChainId).toBe("qorechain-diana");
    expect(state.latestHeight).toBe(10967000n);
    expect(state.pqKeyRegistryLive).toBe(true);
  });

  it("refuses a wrong EVM chain id (fail closed)", async () => {
    stubLanes(EVM_WRONG);
    const result = connectChain(ENDPOINTS);
    await expect(result).rejects.toBeInstanceOf(WrongNetworkError);
    await expect(result).rejects.toThrow(/chain id 1 /);
  });

  it("refuses a wrong Cosmos chain id", async () => {
    const wrongRest = {
      ...restRoutes,
      "/cosmos/base/tendermint/v1beta1/node_info": {
        default_node_info: { network: "some-other-chain", chain_id: "some-other-chain" },
      },
    };
    stubLanes(EVM_OK, wrongRest);
    await expect(connectChain(ENDPOINTS)).rejects.toThrow(/some-other-chain/);
  });

  it("reports the actual ids in WrongNetworkError for diagnostics", async () => {
    stubLanes(EVM_WRONG);
    await expect(connectChain(ENDPOINTS)).rejects.toMatchObject({
      actualEvmChainId: 1,
      actualCosmosChainId: null,
    });
  });
});

describe("fetchers (offline)", () => {
  it("fetchEvmChainId decodes hex results", async () => {
    stubLanes(EVM_OK);
    expect(await fetchEvmChainId(ENDPOINTS.evmRpc)).toBe(9800);
  });

  it("fetchCosmosChainId reads node_info.network", async () => {
    stubLanes(EVM_OK);
    expect(await fetchCosmosChainId(ENDPOINTS.rest)).toBe("qorechain-diana");
  });
});
