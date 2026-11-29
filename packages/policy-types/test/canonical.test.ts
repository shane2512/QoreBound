import { describe, expect, it } from "vitest";
import {
  canonicalJson,
  derivePolicyId,
  envelopeAad,
  intentHash,
  onchainReceiptHash,
  policyHash,
  receiptHash,
  requestCommitment,
  type Hex,
  type IntentFields,
  type PolicyFields,
  type ReceiptFields,
} from "../src/index.js";

const A = "0x1111111111111111111111111111111111111111" as const;
const B = "0x2222222222222222222222222222222222222222" as const;
const C = "0x3333333333333333333333333333333333333333" as const;
const KERNEL = "0x4444444444444444444444444444444444444444" as const;
const ASSET = "0x5555555555555555555555555555555555555555" as const;
const SALT = ("0x" + "ab".repeat(32)) as Hex;
const NONCE = ("0x" + "ee".repeat(32)) as Hex;
const REQUEST = ("0x" + "cd".repeat(32)) as Hex;

export const basePolicy: PolicyFields = {
  policyId: derivePolicyId(A, SALT),
  version: 1,
  owner: A,
  agentIdentity: B,
  recipient: C,
  asset: ASSET,
  target: ASSET,
  maxAmount: "8000000",
  budget: null,
  startTime: 1000,
  expiry: 2000,
  executionLimit: 1,
  authMode: "pq-required",
  requestCommitment: REQUEST,
};

export const baseIntent: IntentFields = {
  kernelAddress: KERNEL,
  version: 1,
  chainId: "qorechain-diana",
  evmChainId: 9800,
  policyId: basePolicy.policyId,
  policyHash: policyHash(basePolicy),
  requestCommitment: REQUEST,
  agentAddress: B,
  recipient: C,
  asset: ASSET,
  target: ASSET,
  amount: "7500000",
  nonce: NONCE,
  validAfter: 1000,
  validUntil: 1900,
  toolDigest: ("0x" + "01".repeat(32)) as Hex,
};

export const baseReceipt: ReceiptFields = {
  receiptVersion: 1,
  policyId: basePolicy.policyId,
  policyHash: baseIntent.policyHash,
  requestCommitment: baseIntent.requestCommitment,
  intentHash: intentHash(baseIntent),
  txHash: ("0x" + "ef".repeat(32)) as string,
  outcome: "EXECUTED",
  reasonCode: null,
  nonce: NONCE,
  blockRef: { height: 10_967_000, timestamp: 1_795_953_361 },
  agentIdentity: B,
  verifierVersion: "1.0.0",
};

describe("canonicalJson", () => {
  it("is key-order independent (stable serialization)", () => {
    const a = canonicalJson({ b: 1, a: { y: 2, x: 3 } });
    const b = canonicalJson({ a: { x: 3, y: 2 }, b: 1 });
    expect(a).toBe(b);
    expect(a).toBe('{"a":{"x":3,"y":2},"b":1}');
  });

  it("preserves array order (order is semantic)", () => {
    expect(canonicalJson([3, 1, 2])).toBe("[3,1,2]");
    expect(canonicalJson([1, 3, 2])).not.toBe(canonicalJson([3, 1, 2]));
  });

  it("rejects non-safe-integer numbers instead of silently rounding", () => {
    expect(() => canonicalJson({ v: 0.5 })).toThrow(/non-safe-integer/);
    expect(() => canonicalJson({ v: Number.MAX_SAFE_INTEGER + 1 })).toThrow(/non-safe-integer/);
    expect(() => canonicalJson({ v: NaN })).toThrow(/non-safe-integer/);
  });

  it("handles null and unicode deterministically", () => {
    expect(canonicalJson(null)).toBe("null");
    expect(canonicalJson({ k: "ü" })).toBe('{"k":"ü"}');
  });
});

describe("policyHash", () => {
  it("is deterministic for identical policies", () => {
    expect(policyHash(basePolicy)).toBe(policyHash({ ...basePolicy }));
  });

  it("changes when ANY authority-relevant field changes", () => {
    const base = policyHash(basePolicy);
    const mutations: Array<[string, PolicyFields]> = [
      ["owner", { ...basePolicy, owner: B }],
      ["agentIdentity", { ...basePolicy, agentIdentity: C }],
      ["recipient", { ...basePolicy, recipient: A }],
      ["asset", { ...basePolicy, asset: A }],
      ["target", { ...basePolicy, target: B }],
      ["policyId", { ...basePolicy, policyId: SALT }],
      ["version", { ...basePolicy, version: 2 }],
      ["maxAmount", { ...basePolicy, maxAmount: "8000001" }],
      ["budget", { ...basePolicy, budget: "1000000" }],
      ["startTime", { ...basePolicy, startTime: 1001 }],
      ["expiry", { ...basePolicy, expiry: 2001 }],
      ["executionLimit", { ...basePolicy, executionLimit: 2 }],
      ["requestCommitment", { ...basePolicy, requestCommitment: NONCE }],
    ];
    for (const [field, mutated] of mutations) {
      expect(policyHash(mutated), `field ${field}`).not.toBe(base);
    }
  });

  it("produces distinct, domain-separated hashes for policy, intent, receipt", () => {
    const p = policyHash(basePolicy);
    const i = intentHash(baseIntent);
    const r = receiptHash(baseReceipt);
    expect(new Set([p, i, r]).size).toBe(3);
  });

  it("produces 32-byte 0x hex", () => {
    expect(policyHash(basePolicy)).toMatch(/^0x[0-9a-f]{64}$/);
  });

  it("matches the Foundry ABI test vectors", () => {
    expect(basePolicy.policyId).toBe(
      "0xb7ff36d697a6fde72de475d4417893b0f76c6eac829e7ab1c9495780e0158e43",
    );
    expect(policyHash(basePolicy)).toBe(
      "0x4ba5d7537992230448ddfdb458c08209d1b4bad06afd133340d0977991ee8fd4",
    );
    expect(intentHash(baseIntent)).toBe(
      "0x9248d8572e273fd0c623bd863a93165324225feae933ac1ba9c42889b94992c5",
    );
    expect(
      onchainReceiptHash({
        evmChainId: baseIntent.evmChainId,
        kernelAddress: baseIntent.kernelAddress,
        sequence: 1n,
        policyId: basePolicy.policyId,
        policyHash: baseIntent.policyHash,
        requestCommitment: baseIntent.requestCommitment,
        intentHash: intentHash(baseIntent),
        nonce: baseIntent.nonce,
        agentIdentity: basePolicy.agentIdentity,
        reasonCode: "RECIPIENT_NOT_ALLOWED",
        blockNumber: 30n,
        timestamp: 1100n,
      }),
    ).toBe("0xb4f0e760c5a938e0599024a23ee9ff6586d67876f0ac64af913d99ece91c0cc0");
  });
});

describe("intentHash / receiptHash", () => {
  it("intentHash is deterministic and amount/nonce/expiry-sensitive", () => {
    const base = intentHash(baseIntent);
    expect(intentHash({ ...baseIntent })).toBe(base);
    expect(intentHash({ ...baseIntent, amount: "7500001" })).not.toBe(base);
    expect(intentHash({ ...baseIntent, nonce: SALT })).not.toBe(base);
    expect(intentHash({ ...baseIntent, validUntil: 1899 })).not.toBe(base);
    expect(intentHash({ ...baseIntent, kernelAddress: A })).not.toBe(base);
    expect(intentHash({ ...baseIntent, evmChainId: 1 })).not.toBe(base);
    expect(intentHash({ ...baseIntent, chainId: "different-chain" })).not.toBe(base);
    expect(intentHash({ ...baseIntent, target: B })).not.toBe(base);
  });

  it("receiptHash is deterministic and outcome-sensitive", () => {
    const base = receiptHash(baseReceipt);
    expect(receiptHash({ ...baseReceipt })).toBe(base);
    expect(
      receiptHash({ ...baseReceipt, outcome: "REJECTED", reasonCode: "AMOUNT_LIMIT_EXCEEDED" }),
    ).not.toBe(base);
  });
});

describe("requestCommitment", () => {
  it("is reproducible from the same ciphertext and salt", () => {
    const ct = new Uint8Array([1, 2, 3, 4]);
    const salt = new Uint8Array([9, 8, 7]);
    expect(requestCommitment(ct, salt)).toBe(
      requestCommitment(new Uint8Array([1, 2, 3, 4]), new Uint8Array([9, 8, 7])),
    );
  });

  it("changes when ciphertext or salt changes (tamper detection)", () => {
    const salt = new Uint8Array([9, 8, 7]);
    const base = requestCommitment(new Uint8Array([1, 2, 3, 4]), salt);
    expect(requestCommitment(new Uint8Array([1, 2, 3, 5]), salt)).not.toBe(base);
    expect(requestCommitment(new Uint8Array([1, 2, 3, 4]), new Uint8Array([9, 8, 6]))).not.toBe(
      base,
    );
  });
});

describe("envelopeAad", () => {
  const fields = {
    cosmosChainId: "qorechain-diana",
    evmChainId: 9800,
    recipient: C,
    policyId: basePolicy.policyId,
    requestNonce: "n-1",
    expiry: 1900,
    algorithmIdentifier: "ML-KEM-1024",
  } as const;

  it("binds every field required by the crypto contract", () => {
    const text = new TextDecoder().decode(envelopeAad(fields));
    for (const needle of [
      "qorechain-diana",
      "9800",
      C,
      basePolicy.policyId,
      "n-1",
      "1900",
      "ML-KEM-1024",
    ]) {
      expect(text, `AAD must contain ${needle}`).toContain(needle);
    }
  });

  it("is deterministic", () => {
    expect(envelopeAad(fields)).toEqual(envelopeAad({ ...fields }));
  });
});
