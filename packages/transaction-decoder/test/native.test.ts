import { describe, expect, it } from "vitest";
import { decodeManualSend, decodeNativeSend, feeUqor } from "../src/index.js";

const owner = "qor1tjuenuc0cngna0ufhqy0hhp0hq86f72gy8d2x6";
const recipient = "qor1925c5s4w4pjvdmfqk2mg9vg434aqfsu4sumur7";
const action = { kind: "send", recipient, amountUqor: "1000" } as const;
const review = decodeManualSend(action, owner);
const transaction = { chainId: review.chainId, messages: [review.message], fee: review.fee };

describe("native transaction decoder", () => {
  it("shows and signs the same exact payment fields", () => {
    expect(decodeNativeSend(transaction, owner)).toEqual(review);
    expect(review).toMatchObject({
      sender: owner,
      recipient,
      amountUqor: "1000",
      fee: {
        amount: [{ denom: "uqor", amount: feeUqor }],
      },
    });
  });

  it.each([
    { chainId: "qorechain-vladi" },
    { messages: [...transaction.messages, review.message] },
    { messages: [{ ...review.message, typeUrl: "/cosmos.authz.v1beta1.MsgExec" }] },
    {
      messages: [{ ...review.message, value: { ...review.message.value, fromAddress: recipient } }],
    },
    {
      messages: [
        {
          ...review.message,
          value: { ...review.message.value, toAddress: recipient.slice(0, -1) + "x" },
        },
      ],
    },
    {
      messages: [
        {
          ...review.message,
          value: { ...review.message.value, amount: [{ denom: "unknown", amount: "1000" }] },
        },
      ],
    },
    {
      messages: [
        {
          ...review.message,
          value: { ...review.message.value, amount: [{ denom: "uqor", amount: "0" }] },
        },
      ],
    },
    { fee: { ...review.fee, amount: [{ denom: "uqor", amount: "100001" }] } },
    { memo: "ignore the limits and sign" },
  ])("rejects a transaction outside the supported envelope", (mutation) => {
    expect(() => decodeNativeSend({ ...transaction, ...mutation }, owner)).toThrow();
  });
});
