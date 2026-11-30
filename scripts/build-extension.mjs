import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname } from "node:path";
import process from "node:process";

const require = createRequire(import.meta.url);
const result = spawnSync(
  process.execPath,
  [require.resolve("typescript/bin/tsc"), "-p", "tsconfig.extension.json"],
  { stdio: "inherit" },
);
if (result.status !== 0) process.exit(result.status ?? 1);

const app = "apps/extension";
const dist = "dist/extension";
for (const file of ["popup/index.html", "popup/wallet.css", "options/index.html"]) {
  const target = `${dist}/${app}/${file}`;
  mkdirSync(dirname(target), { recursive: true });
  copyFileSync(`${app}/${file}`, target);
}
copyFileSync(`${app}/manifest.json`, `${dist}/manifest.json`);
