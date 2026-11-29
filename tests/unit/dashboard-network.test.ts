import { describe, expect, it } from "vitest";
import { networkPage } from "../../apps/dashboard/network.js";
import { TESTNET_ENDPOINTS } from "../../packages/config/src/index.js";

describe("dashboard network status", () => {
  it("shows the verified chain IDs and the height from the chain client", async () => {
    const result = await networkPage(async () => ({
      cosmosChainId: "qorechain-diana",
      evmChainId: 9800,
      latestHeight: 10970123n,
      pqKeyRegistryLive: true,
      protocolFeatures: [],
      endpoints: TESTNET_ENDPOINTS,
    }));
    expect(result.status).toBe(200);
    expect(result.html).toContain("Diana testnet verified");
    expect(result.html).toContain("<dd>qorechain-diana</dd>");
    expect(result.html).toContain("<dd>9800</dd>");
    expect(result.html).toContain("<dd>10970123</dd>");
  });

  it("returns an unavailable page when the chain cannot be verified", async () => {
    const result = await networkPage(async () => {
      throw new Error("Endpoint unavailable");
    });
    expect(result.status).toBe(503);
    expect(result.html).toContain("could not be verified");
    expect(result.html).not.toContain("Diana testnet verified");
  });
});
