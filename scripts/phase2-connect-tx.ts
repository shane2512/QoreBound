/**
 * Phase 2 evidence script: prove Bound is connected to the real Diana testnet.
 *
 *   pnpm tx:connect
 *
 * Steps (all against live testnet):
 *   1. load + validate .env (fails clearly if incomplete),
 *   2. connect and assert both lanes are qorechain-diana / 9800,
 *   3. print the owner account's addresses and balance (read-only),
 *   4. register the owner's ML-DSA-87 key if not yet registered (bootstrap),
 *   5. send one small native QOR transfer, hybrid-signed,
 *   6. wait for confirmation, verify the PQ layer event, print the explorer link.
 *
 * No secret material is ever printed. Requires faucet funds first:
 * https://dashboard.qorechain.io/faucet (sign-in, 100 QOR / 24 h).
 */
import { loadEnv } from "@bound/config";
import {
  assertRequiredFeatures,
  connectChain,
  explorerTxUrl,
  loadUnifiedAccount,
  readAccountNumberAndSequence,
  readPqKeyStatus,
  registerPqKey,
  sendNativeQor,
} from "@bound/chain-client";

async function getJson(url: string): Promise<never | Record<string, unknown>> {
  const res = await fetch(url, { signal: AbortSignal.timeout(20000) });
  return (await res.json()) as never;
}

async function balanceUqor(rest: string, cosmos: string): Promise<bigint> {
  const body = (await getJson(`${rest}/cosmos/bank/v1beta1/balances/${cosmos}`)) as {
    balances?: { denom: string; amount: string }[];
  };
  const b = body.balances?.find((x) => x.denom === "uqor")?.amount ?? "0";
  return BigInt(b);
}

async function waitForTx(
  rest: string,
  txHash: string,
  tries = 30,
): Promise<Record<string, unknown> | null> {
  for (let i = 0; i < tries; i++) {
    const body = (await getJson(`${rest}/cosmos/tx/v1beta1/txs/${txHash}`)) as {
      tx_response?: {
        code?: number;
        height?: string;
        events?: { type: string; attributes: { key: string; value: string }[] }[];
      };
    };
    if (body.tx_response) {
      const ev = (body.tx_response.events ?? [])
        .filter((e) => e.type === "pqc_hybrid_verify")
        .flatMap((e) => e.attributes ?? []);
      const verified = ev.some((a) => a.key === "status" && a.value === "verified");
      return {
        code: body.tx_response.code ?? -1,
        height: body.tx_response.height,
        pqcVerified: verified,
      };
    }
    await new Promise((r) => setTimeout(r, 2000));
  }
  return null;
}

function fmt(qor: bigint): string {
  return `${Number(qor) / 1e6} QOR`;
}

async function main(): Promise<void> {
  const env = loadEnv();
  console.log("[1/6] connecting and asserting network identity...");
  const state = await connectChain(env);
  assertRequiredFeatures(state);
  console.log(
    `      evmChainId=${state.evmChainId} cosmosChainId=${state.cosmosChainId} height=${state.latestHeight}`,
  );

  const owner = await loadUnifiedAccount(env.ownerMnemonic as string);
  console.log(`[2/6] owner: ${owner.cosmos}  (evm: ${owner.evm})`);

  const bal = await balanceUqor(state.endpoints.rest, owner.cosmos);
  console.log(`[3/6] balance: ${fmt(bal)}`);
  if (bal < 200000n) {
    throw new Error(
      "Insufficient testnet QOR. Fund the address above at " +
        env.faucet +
        " (sign-in, 100 QOR / 24 h) and re-run.",
    );
  }

  const pq = await readPqKeyStatus(state.endpoints.rest, owner.cosmos);
  if (!pq.registered) {
    console.log("[4/6] registering ML-DSA-87 key (one-time bootstrap, classical-signed)...");
    const reg = await registerPqKey({ account: owner, endpoints: state.endpoints });
    console.log(`      registration: code=${reg.code} tx=${reg.txHash}`);
    if (reg.code !== 0) throw new Error(`registration refused: ${reg.rawLog}`);
    const acc = await readAccountNumberAndSequence(state.endpoints.rest, owner.cosmos);
    console.log(`      account now exists: ${acc.exists}`);
  } else {
    console.log("[4/6] ML-DSA-87 key already registered — skipping bootstrap.");
  }

  console.log("[5/6] sending hybrid-signed native transfer (0.001 QOR self-transfer)...");
  const tx = await sendNativeQor({
    account: owner,
    to: owner.cosmos,
    amountUqor: "1000",
    endpoints: state.endpoints,
    memo: "Bound Phase 2: real confirmed testnet transaction",
  });
  console.log(`      broadcast: code=${tx.code} tx=${tx.txHash}`);
  if (tx.code !== 0) throw new Error(`transfer refused: ${tx.rawLog}`);

  console.log("[6/6] waiting for confirmation...");
  const receipt = await waitForTx(state.endpoints.rest, tx.txHash);
  console.log("      receipt:", JSON.stringify(receipt));
  console.log("");
  console.log("EXPLORER:", explorerTxUrl(env.explorer, tx.txHash));
  console.log("RECORD THIS in deployments/PHASE2_TX.md as Phase 2 exit evidence.");
}

main().catch((err: unknown) => {
  console.error("FAILED:", err instanceof Error ? err.message : err);
  process.exitCode = 1;
});
