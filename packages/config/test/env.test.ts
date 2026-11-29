import { describe, expect, it } from "vitest";
import { SUPPORTED_EVM_CHAIN_ID, TESTNET_ENDPOINTS, ConfigError, loadEnv } from "../src/index.js";

const MNEMONIC =
  "abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about";

describe("loadEnv", () => {
  it("accepts a valid mnemonic-based config", () => {
    const env = loadEnv({ QORE_NETWORK: "testnet", QORE_OWNER_MNEMONIC: MNEMONIC });
    expect(env.network).toBe("testnet");
    expect(env.rest).toBe(TESTNET_ENDPOINTS.rest);
    expect(env.evmRpc).toBe(TESTNET_ENDPOINTS.evmRpc);
  });

  it("rejects mainnet outright (fail closed on the wrong network)", () => {
    expect(() => loadEnv({ QORE_NETWORK: "mainnet", QORE_OWNER_MNEMONIC: MNEMONIC })).toThrow(
      ConfigError,
    );
    expect(() => loadEnv({ QORE_NETWORK: "mainnet", QORE_OWNER_MNEMONIC: MNEMONIC })).toThrow(
      /only "testnet" is supported/,
    );
  });

  it("reports every missing variable at once, with a pointer to the policy", () => {
    try {
      loadEnv({});
      expect.unreachable("loadEnv must throw on empty env");
    } catch (e) {
      expect(e).toBeInstanceOf(ConfigError);
      const err = e as ConfigError;
      expect(err.missing).toContain("QORE_NETWORK");
      expect(err.missing.some((m) => m.includes("QORE_OWNER_MNEMONIC"))).toBe(true);
      expect(err.message).toContain("SECRET_HANDLING");
    }
  });

  it("requires a QRC1 recovery code when only a private key is given", () => {
    const key = "0x" + "11".repeat(32);
    expect(() => loadEnv({ QORE_NETWORK: "testnet", QORE_OWNER_PRIVATE_KEY: key })).toThrow(
      /QORE_OWNER_PQC_RECOVERY_CODE/,
    );
  });

  it("rejects malformed mnemonics", () => {
    expect(() =>
      loadEnv({ QORE_NETWORK: "testnet", QORE_OWNER_MNEMONIC: "not a mnemonic" }),
    ).toThrow(ConfigError);
  });

  it("supports endpoint overrides", () => {
    const env = loadEnv({
      QORE_NETWORK: "testnet",
      QORE_OWNER_MNEMONIC: MNEMONIC,
      QORE_EVM_RPC_URL: "http://127.0.0.1:8545",
    });
    expect(env.evmRpc).toBe("http://127.0.0.1:8545");
    expect(SUPPORTED_EVM_CHAIN_ID).toBe(9800);
  });
});
