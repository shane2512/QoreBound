import { readFile } from "node:fs/promises";
import { createPublicClient, http, type Hash } from "viem";
import { serializeReceipt, verifyReceipt } from "../apps/verifier/verify-receipt.js";
import { TESTNET_ENDPOINTS } from "../packages/config/src/index.js";

// Kernel from the verified Phase 3 deployment. This script has no wallet access.
const DIANA_KERNEL = "0x9C6373e8623bEcB0eEd67348BB4edB0086c0c779";

async function main() {
  const [hash, claimPath, extra] = process.argv.slice(2);
  if (!hash || !/^0x[0-9a-fA-F]{64}$/.test(hash) || extra) {
    throw new Error(
      "Usage: tsx scripts/phase7-verify.ts <EVM transaction hash> [claimed receipt JSON file]",
    );
  }
  const claim: unknown = claimPath ? JSON.parse(await readFile(claimPath, "utf8")) : undefined;
  const client = createPublicClient({
    transport: http(TESTNET_ENDPOINTS.evmRpc, { timeout: 15_000, retryCount: 0 }),
  });
  const result = await verifyReceipt(client, DIANA_KERNEL, hash.toLowerCase() as Hash, claim);
  console.log(result.status);
  if (result.status === "VALID") {
    console.log(`Receipt ID ${result.receiptId}`);
    console.log(`On-chain commitment ${result.anchor}`);
    console.log(`Export hash ${result.exportHash}`);
    console.log(serializeReceipt(result.receipt));
    return;
  }
  console.error(result.reason);
  process.exitCode = result.status === "INVALID" ? 1 : 2;
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Verifier failed");
  process.exitCode = 1;
});
