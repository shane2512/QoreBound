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
// tsx already installs this same pinned bundler in older local checkouts.
const esbuild = require(require.resolve("esbuild", { paths: [".", require.resolve("tsx")] }));
esbuild.buildSync({
  entryPoints: [`${app}/background/index.ts`],
  outfile: `${dist}/${app}/background/index.js`,
  bundle: true,
  platform: "browser",
  format: "esm",
  target: "chrome102",
  minify: true,
});
esbuild.buildSync({
  entryPoints: [`${app}/content/demo-site.ts`],
  outfile: `${dist}/${app}/content/demo-site.js`,
  bundle: true,
  platform: "browser",
  format: "iife",
  target: "chrome102",
  minify: true,
});
for (const file of [
  "icons/icon-16.png",
  "icons/icon-32.png",
  "icons/icon-48.png",
  "icons/icon-128.png",
  "popup/index.html",
  "popup/wallet.css",
  "popup/vendor/qr.min.js",
  "popup/vendor/LICENSE",
  "popup/tokens.css",
  "options/index.html",
  "options/redirect.js",
]) {
  const target = `${dist}/${app}/${file}`;
  mkdirSync(dirname(target), { recursive: true });
  copyFileSync(`${app}/${file}`, target);
}
copyFileSync(`${app}/manifest.json`, `${dist}/manifest.json`);
