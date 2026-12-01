import { toEvmAddress } from "@qorechain/evm/window";
import { SUPPORTED_COSMOS_CHAIN_ID } from "../../config/src/index.js";
import type { NativeAction } from "../../shared-types/src/vault-messages.js";

const accountPattern = /^qor1[0-9a-z]{38}$/;
const amountPattern = /^[1-9]\d{0,18}$/;
const typeUrl = "/cosmos.bank.v1beta1.MsgSend";
const denom = "uqor";
export const feeUqor = "100000";
const gas = "800000";

function object(value: unknown, keys: readonly string[]): Record<string, unknown> {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value) ||
    Object.keys(value).length !== keys.length ||
    keys.some((key) => !Object.hasOwn(value, key))
  )
    throw new Error("This transaction cannot be safely explained.");
  return value as Record<string, unknown>;
}

function validAddress(value: unknown): value is string {
  if (typeof value !== "string" || !accountPattern.test(value)) return false;
  try {
    toEvmAddress(value);
    return true;
  } catch {
    return false;
  }
}

/** Decode the entire transaction being reviewed, including the fee and sender. */
export function decodeNativeSend(input: unknown, owner: string) {
  const tx = object(input, ["chainId", "messages", "fee"]);
  if (tx.chainId !== SUPPORTED_COSMOS_CHAIN_ID)
    throw new Error("This transaction is not on Diana.");
  if (!Array.isArray(tx.messages) || tx.messages.length !== 1)
    throw new Error("Only one native QOR transfer can be reviewed at a time.");
  const message = object(tx.messages[0], ["typeUrl", "value"]);
  if (message.typeUrl !== typeUrl) throw new Error("This transaction method is unsupported.");
  const value = object(message.value, ["fromAddress", "toAddress", "amount"]);
  if (!validAddress(owner) || value.fromAddress !== owner)
    throw new Error("The sender must be the unlocked wallet.");
  if (!validAddress(value.toAddress)) throw new Error("Enter a valid QoreChain recipient.");
  if (value.toAddress === owner) throw new Error("Choose a recipient other than this wallet.");
  if (!Array.isArray(value.amount) || value.amount.length !== 1)
    throw new Error("Only one native QOR asset is supported.");
  const coin = object(value.amount[0], ["denom", "amount"]);
  if (coin.denom !== denom) throw new Error("Only native QOR is supported.");
  if (typeof coin.amount !== "string" || !amountPattern.test(coin.amount))
    throw new Error("Enter a positive amount.");
  const fee = object(tx.fee, ["amount", "gas"]);
  if (fee.gas !== gas || !Array.isArray(fee.amount) || fee.amount.length !== 1)
    throw new Error("The transaction fee differs from the wallet fee.");
  const feeCoin = object(fee.amount[0], ["denom", "amount"]);
  if (feeCoin.denom !== denom || feeCoin.amount !== feeUqor)
    throw new Error("The transaction fee differs from the wallet fee.");

  return {
    chainId: SUPPORTED_COSMOS_CHAIN_ID,
    sender: owner,
    recipient: value.toAddress,
    amountUqor: coin.amount,
    message: {
      typeUrl,
      value: {
        fromAddress: owner,
        toAddress: value.toAddress,
        amount: [{ denom, amount: coin.amount }],
      },
    },
    fee: { amount: [{ denom, amount: feeUqor }], gas },
  };
}

export function decodeManualSend(action: Extract<NativeAction, { kind: "send" }>, owner: string) {
  return decodeNativeSend(
    {
      chainId: SUPPORTED_COSMOS_CHAIN_ID,
      messages: [
        {
          typeUrl,
          value: {
            fromAddress: owner,
            toAddress: action.recipient,
            amount: [{ denom, amount: action.amountUqor }],
          },
        },
      ],
      fee: { amount: [{ denom, amount: feeUqor }], gas },
    },
    owner,
  );
}
