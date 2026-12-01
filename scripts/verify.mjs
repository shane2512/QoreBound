import { spawnSync } from "node:child_process";
import console from "node:console";
import { createRequire } from "node:module";
import process from "node:process";
import { fileURLToPath, URL } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const require = createRequire(import.meta.url);
const pnpmCli = process.env.npm_execpath;
const args = process.argv.slice(2);
if (!pnpmCli || args.some((arg) => arg !== "--live")) {
  console.error("Usage: pnpm verify [--live]");
  process.exit(1);
}

function run(command, arguments_) {
  const result = spawnSync(command, arguments_, { cwd: root, stdio: "inherit" });
  if (result.error) console.error(result.error.message);
  if (result.status !== 0) process.exit(result.status ?? 1);
}

function pnpm(...arguments_) {
  run(process.execPath, [pnpmCli, "--config.verify-deps-before-run=false", ...arguments_]);
}

run(process.execPath, [require.resolve("typescript/bin/tsc"), "--project", "tsconfig.verify.json"]);
run(process.execPath, ["scripts/build-extension.mjs"]);
pnpm("run", "lint");
pnpm("run", "test");
run("forge", ["test", "--root", "contracts"]);

if (args.includes("--live")) {
  pnpm("run", "test:live");
  const paymentHashes = [
    "0x2ebe4568dd86c72e15ab4b4fc1846cb0f88656afe9fd32d316b7ff5541a452ee",
    "0xd55e7730697e37bb274865c7afdcab7474caa243cf7f8194ef328f0624fa4c59",
  ];
  for (const hash of paymentHashes) {
    pnpm("exec", "tsx", "scripts/phase7-verify.ts", hash);
  }
}
