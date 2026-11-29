import { ALGORITHM_ML_KEM_1024, deriveSealKeys, signRecipientCard } from "@qorechain/qoreseal";
import { fetchKemKey } from "@qorechain/qoreseal/network";
import { msg, type UnifiedAccount } from "@qorechain/sdk";
import { hexToBytes, toHex, type Hex } from "viem";
import { SUPPORTED_COSMOS_CHAIN_ID } from "../../config/src/index.js";

/** Enrolls the disposable testnet owner without replacing a different registered key. */
export async function prepareTestnetRecipient(
  mnemonic: string,
  account: UnifiedAccount,
  rest: string,
  register: (message: ReturnType<typeof msg.pqc.registerKemKey>) => Promise<void>,
) {
  const keys = deriveSealKeys({ mnemonic, index: 0 });
  const read = () => fetchKemKey({ rest, address: account.cosmos });
  let status = await read();
  if (!status.registered) {
    await register(
      msg.pqc.registerKemKey({
        sender: account.cosmos,
        algorithmId: ALGORITHM_ML_KEM_1024,
        publicKey: keys.mlkemPublicKey,
      }),
    );
    status = await read();
  }
  if (
    !status.registered ||
    status.algorithmId !== ALGORITHM_ML_KEM_1024 ||
    !status.publicKey ||
    toHex(status.publicKey) !== toHex(keys.mlkemPublicKey)
  )
    throw new Error("Diana KEM key does not match the disposable proof wallet");

  const card = signRecipientCard({
    chainId: SUPPORTED_COSMOS_CHAIN_ID,
    address: account.cosmos,
    keys,
    classicalKey: {
      type: "eth_secp256k1",
      privateKey: hexToBytes(account.privateKey as Hex),
      publicKey: hexToBytes(account.publicKey as Hex),
    },
    pqKey: account.pqc,
  });
  return { keys, card };
}
