import { generateSealKeys, signRecipientCard } from "@qorechain/qoreseal";
import { deriveUnifiedAccount, generateMnemonic } from "@qorechain/sdk";
import { getAddress, hexToBytes } from "viem";
import type { RequestBinding } from "../src/envelope.js";

export async function recipientFixture() {
  const owner = await deriveUnifiedAccount(generateMnemonic(128), 0);
  const keys = generateSealKeys();
  const card = signRecipientCard({
    chainId: "qorechain-diana",
    address: owner.cosmos,
    keys,
    classicalKey: {
      type: "eth_secp256k1",
      privateKey: hexToBytes(getHex(owner.privateKey)),
      publicKey: hexToBytes(getHex(owner.publicKey)),
    },
    pqKey: owner.pqc,
  });
  const binding: RequestBinding = {
    recipient: getAddress(owner.evm),
    policyId: "0x1111111111111111111111111111111111111111111111111111111111111111",
    nonce: "0x2222222222222222222222222222222222222222222222222222222222222222",
    expiry: 2_000_000_000,
  };
  return {
    keys,
    card,
    binding,
    registry(url: string, kemKey = keys.mlkemPublicKey) {
      if (url.endsWith(`/qorechain/pqc/v1/kem/${owner.cosmos}`)) {
        return Response.json({
          found: true,
          key: { algorithm_id: 2, public_key: Buffer.from(kemKey).toString("base64") },
        });
      }
      if (url.endsWith(`/qorechain/pqc/v1/account/${owner.cosmos}`)) {
        return Response.json({
          found: true,
          account: {
            algorithm_id: 1,
            possession_proven: true,
            public_key: Buffer.from(owner.pqc.publicKey).toString("base64"),
          },
        });
      }
      throw new Error("Unexpected registry request");
    },
  };
}

function getHex(value: string): `0x${string}` {
  if (!value.startsWith("0x")) throw new Error("Expected a hex key");
  return value as `0x${string}`;
}
