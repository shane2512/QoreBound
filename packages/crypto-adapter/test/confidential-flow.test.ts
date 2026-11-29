import { hexToBytes, toHex } from "viem";
import { afterEach, expect, it, vi } from "vitest";
import {
  openConfidentialRequest,
  submitConfidentialRequest,
} from "../../../apps/dashboard/confidential-client.js";
import { createRequestStore } from "../../../apps/dashboard/request-store.js";
import { COMMITMENT_SALT_BYTES, REQUESTS_PATH } from "../../../apps/dashboard/request-wire.js";
import { requestCommitment } from "../../policy-types/src/index.js";
import { recipientFixture } from "./recipient-fixture.js";

afterEach(() => vi.unstubAllGlobals());

it("sends only the ciphertext and commitment, then opens the stored request locally", async () => {
  const { binding, card, keys, registry } = await recipientFixture();
  const store = createRequestStore();
  const invoice = "Private test invoice for bearings, quantity 12";
  const uploads: string[] = [];
  vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
    if (url === REQUESTS_PATH && init?.method === "POST") {
      const body = String(init.body);
      uploads.push(body);
      return store("POST", url, body);
    }
    expect(init?.body).toBeUndefined();
    return registry(url);
  });
  const sealed = await submitConfidentialRequest(new TextEncoder().encode(invoice), binding, card);
  expect(uploads).toEqual([JSON.stringify(sealed)]);
  expect(Object.keys(sealed).sort()).toEqual(["ciphertext", "commitment"]);
  expect(uploads[0]).not.toContain(invoice);
  expect(uploads[0]).not.toContain(binding.policyId);
  expect(store("POST", REQUESTS_PATH, JSON.stringify({ ...sealed, invoice })).status).toBe(400);
  const response = store("GET", `${REQUESTS_PATH}/${sealed.commitment}`);
  expect(response.status).toBe(200);
  const stored: unknown = await response.json();
  const plaintext = openConfidentialRequest(stored, binding, keys);
  expect(new TextDecoder().decode(plaintext)).toBe(invoice);

  const bytes = hexToBytes(sealed.ciphertext);
  const salt = bytes.subarray(0, COMMITMENT_SALT_BYTES);
  const envelope = bytes.subarray(COMMITMENT_SALT_BYTES);
  expect(requestCommitment(envelope, salt)).toBe(sealed.commitment);
  const last = bytes.length - 1;
  bytes[last] = (bytes[last] ?? 0) ^ 1;
  const tampered = { ...sealed, ciphertext: toHex(bytes) };
  expect(store("POST", REQUESTS_PATH, JSON.stringify(tampered)).status).toBe(400);
  const rehashed = { ...tampered, commitment: requestCommitment(envelope, salt) };
  expect(() => openConfidentialRequest(rehashed, binding, keys)).toThrow("DECRYPTION_FAILED");
});
