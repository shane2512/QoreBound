import { describe, expect, it } from "vitest";
import { judgePage } from "../../apps/dashboard/judge.js";

const hash = `0x${"a".repeat(64)}` as const;

describe("judge walkthrough", () => {
  it("keeps the recorded payment and all eight replay cases available without RPC", () => {
    const html = judgePage();
    expect(html).toContain("Recorded Diana run");
    expect(html).toContain("Recorded read-only checks");
    expect(html.match(/<details class="case">/g)).toHaveLength(8);
    expect(html).toContain("CLASSICAL_ONLY_AUTHORIZATION");
    expect(html).toContain("NONCE_ALREADY_USED");
    expect(html).toContain('href="/verify#receipt"');
    expect(html).not.toContain("Receipt verified live");
  });

  it("reports unavailable evidence without treating the recorded payment as a live result", () => {
    const html = judgePage({ status: "INCOMPLETE_EVIDENCE", reason: "RPC unavailable" });
    expect(html).toContain("Live check unavailable");
    expect(html).toContain("Recorded read-only checks");
    expect(html).not.toContain("Receipt verified live");
  });

  it("shows the receipt and block from a successful live verifier result", () => {
    const html = judgePage({
      status: "VALID",
      receiptId: `0x${"0".repeat(63)}3`,
      anchor: hash,
      exportHash: hash,
      receipt: {
        receiptVersion: 1,
        verifierVersion: "1",
        txHash: hash,
        policyId: hash,
        policyHash: hash,
        requestCommitment: hash,
        intentHash: hash,
        outcome: "EXECUTED",
        reasonCode: null,
        nonce: hash,
        blockRef: { height: 11014708, timestamp: 1796022022 },
        agentIdentity: "0xeeD69edEEe7Ae43962b1A89BE133F057ea0e51db",
      },
    });
    expect(html).toContain("Receipt verified live");
    expect(html).toContain("Receipt 3 · block 11014708");
    expect(html).toContain(hash);
  });
});
