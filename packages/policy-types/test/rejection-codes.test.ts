import { describe, expect, it } from "vitest";
import { REJECTION_CODES, isRejectionCode } from "../src/index.js";

describe("rejection codes", () => {
  it("contains exactly the stable codes from ONCHAIN_SPEC", () => {
    expect([...REJECTION_CODES].sort()).toEqual(
      [
        "INVALID_SIGNATURE",
        "POLICY_NOT_FOUND",
        "POLICY_EXPIRED",
        "INTENT_EXPIRED",
        "NONCE_ALREADY_USED",
        "RECIPIENT_NOT_ALLOWED",
        "ASSET_NOT_ALLOWED",
        "AMOUNT_LIMIT_EXCEEDED",
        "TARGET_NOT_ALLOWED",
        "REQUEST_COMMITMENT_MISMATCH",
        "CLASSICAL_ONLY_AUTHORIZATION",
      ].sort(),
    );
  });

  it("isRejectionCode distinguishes codes from unknown strings", () => {
    expect(isRejectionCode("NONCE_ALREADY_USED")).toBe(true);
    expect(isRejectionCode("MADE_UP_CODE")).toBe(false);
    expect(isRejectionCode(42)).toBe(false);
  });
});
