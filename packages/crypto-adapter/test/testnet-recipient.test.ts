import { deriveUnifiedAccount, generateMnemonic } from "@qorechain/sdk";
import { afterEach, expect, it, vi } from "vitest";
import { prepareTestnetRecipient } from "../src/testnet-recipient.js";

afterEach(() => vi.unstubAllGlobals());

it("enrolls the QoreSeal KEM key through the SDK and reuses it on retry", async () => {
  const mnemonic = generateMnemonic(128);
  const owner = await deriveUnifiedAccount(mnemonic, 0);
  let publicKey: Uint8Array | undefined;
  vi.stubGlobal("fetch", async (url: string) => {
    expect(url).toBe(`https://api-testnet.qore.host/qorechain/pqc/v1/kem/${owner.cosmos}`);
    return Response.json(
      publicKey
        ? {
            found: true,
            key: { algorithm_id: 2, public_key: Buffer.from(publicKey).toString("base64") },
          }
        : { found: false },
    );
  });
  const register = vi.fn<Parameters<typeof prepareTestnetRecipient>[3]>(
    async ({ typeUrl, value }) => {
      expect(typeUrl).toBe("/qorechain.pqc.v1.MsgRegisterKEMKey");
      expect(value.sender).toBe(owner.cosmos);
      expect(value.algorithmId).toBe(2);
      publicKey = value.publicKey;
    },
  );
  const first = await prepareTestnetRecipient(
    mnemonic,
    owner,
    "https://api-testnet.qore.host",
    register,
  );
  const retry = await prepareTestnetRecipient(
    mnemonic,
    owner,
    "https://api-testnet.qore.host",
    register,
  );
  expect(register).toHaveBeenCalledTimes(1);
  expect(first.card.address).toBe(owner.cosmos);
  expect(retry.keys.mlkemPublicKey).toEqual(publicKey);
});
