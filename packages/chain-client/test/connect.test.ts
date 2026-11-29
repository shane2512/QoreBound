import { describe, expect, it } from "vitest";
import type { AddressInfo } from "node:net";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import {
  connectChain,
  fetchEvmChainId,
  fetchCosmosChainId,
  WrongNetworkError,
} from "../src/index.js";

/**
 * Offline tests: the network-assertion logic is exercised against a local
 * fake HTTP server so the wrong-network detection never depends on the
 * live chain being up. Live read-only tests are in tests/integration.
 */

type Handler = (req: IncomingMessage, res: ServerResponse) => void;

async function withServer(handler: Handler, fn: (base: string) => Promise<void>): Promise<void> {
  const server: Server = createServer(handler);
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  const port = (server.address() as AddressInfo).port;
  try {
    await fn(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise<void>((r) => server.close(() => r()));
  }
}

function json(res: ServerResponse, body: unknown): void {
  res.setHeader("Content-Type", "application/json");
  res.statusCode = 200;
  res.end(JSON.stringify(body));
}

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

function bothLanes(evmBody: unknown, rest: Record<string, unknown> = restRoutes): Handler {
  return (req, res) => {
    if (req.method === "POST") {
      json(res, evmBody);
      return;
    }
    const url = req.url ?? "";
    for (const [path, body] of Object.entries(rest)) {
      if (url.startsWith(path)) {
        json(res, body);
        return;
      }
    }
    res.statusCode = 404;
    res.end(JSON.stringify({ error: "not found" }));
  };
}

describe("connectChain (offline, injected server)", () => {
  it("accepts the supported Diana testnet on both lanes", async () => {
    await withServer(bothLanes(EVM_OK), async (base) => {
      const state = await connectChain({ rest: base, rpc: base, evmRpc: base });
      expect(state.evmChainId).toBe(9800);
      expect(state.cosmosChainId).toBe("qorechain-diana");
      expect(state.latestHeight).toBe(10967000n);
      expect(state.pqKeyRegistryLive).toBe(true);
    });
  }, 15000);

  it("refuses a wrong EVM chain id (fail closed)", async () => {
    await withServer(bothLanes(EVM_WRONG), async (base) => {
      await expect(connectChain({ rest: base, rpc: base, evmRpc: base })).rejects.toBeInstanceOf(
        WrongNetworkError,
      );
      await expect(connectChain({ rest: base, rpc: base, evmRpc: base })).rejects.toThrow(
        /chain id 1 /,
      );
    });
  }, 15000);

  it("refuses a wrong Cosmos chain id", async () => {
    const wrongRest = {
      ...restRoutes,
      "/cosmos/base/tendermint/v1beta1/node_info": {
        default_node_info: { network: "some-other-chain", chain_id: "some-other-chain" },
      },
    };
    await withServer(bothLanes(EVM_OK, wrongRest), async (base) => {
      await expect(connectChain({ rest: base, rpc: base, evmRpc: base })).rejects.toThrow(
        /some-other-chain/,
      );
    });
  }, 15000);

  it("reports the actual ids in WrongNetworkError for diagnostics", async () => {
    await withServer(bothLanes(EVM_WRONG), async (base) => {
      try {
        await connectChain({ rest: base, rpc: base, evmRpc: base });
        expect.unreachable();
      } catch (e) {
        const err = e as WrongNetworkError;
        expect(err.actualEvmChainId).toBe(1);
        expect(err.actualCosmosChainId).toBeNull();
      }
    });
  }, 15000);
});

describe("fetchers (offline)", () => {
  it("fetchEvmChainId decodes hex results", async () => {
    await withServer(
      (_req, res) => json(res, EVM_OK),
      async (base) => {
        expect(await fetchEvmChainId(base)).toBe(9800);
      },
    );
  }, 15000);

  it("fetchCosmosChainId reads node_info.network", async () => {
    await withServer(
      (req, res) => json(res, restRoutes["/cosmos/base/tendermint/v1beta1/node_info"] as unknown),
      async (base) => {
        expect(await fetchCosmosChainId(base)).toBe("qorechain-diana");
      },
    );
  }, 15000);
});
