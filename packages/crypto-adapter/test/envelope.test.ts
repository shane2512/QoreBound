import { generateSealKeys, parseEnvelope } from "@qorechain/qoreseal";
import { afterEach, describe, expect, it, vi } from "vitest";
import { openPurchasePayload, sealPurchasePayload } from "../src/envelope.js";
import { recipientFixture } from "./recipient-fixture.js";

afterEach(() => vi.unstubAllGlobals());

describe("QoreSeal purchase envelopes", () => {
  it("uses the registered ML-KEM-1024 key and authenticates the recipient card and context", async () => {
    const recipient = await recipientFixture();
    vi.stubGlobal("fetch", async (url: string) => recipient.registry(url));
    const plaintext = new TextEncoder().encode("sealed test invoice");
    const { binding, keys, card } = recipient;
    const sealed = await sealPurchasePayload(plaintext, binding, card);
    expect(parseEnvelope(sealed).mode).toBe("hybrid");
    expect(openPurchasePayload(sealed, binding, keys)).toEqual(plaintext);
    for (const altered of [
      { ...binding, recipient: "0x0000000000000000000000000000000000000001" as const },
      { ...binding, policyId: binding.nonce },
      { ...binding, nonce: binding.policyId },
      { ...binding, expiry: binding.expiry + 1 },
    ]) {
      expect(() => openPurchasePayload(sealed, altered, keys)).toThrow("DECRYPTION_FAILED");
    }
    expect(() => openPurchasePayload(sealed, binding, generateSealKeys())).toThrow(
      "DECRYPTION_FAILED",
    );
  });

  it("fails closed when a recipient card no longer matches the registered KEM key", async () => {
    const recipient = await recipientFixture();
    const rotated = generateSealKeys();
    vi.stubGlobal("fetch", async (url: string) => recipient.registry(url, rotated.mlkemPublicKey));
    await expect(
      sealPurchasePayload(new Uint8Array([1, 2]), recipient.binding, recipient.card),
    ).rejects.toThrow("ENCRYPTION_UNAVAILABLE");
  });
});
