import { copyFileSync, mkdirSync, mkdtempSync, renameSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import process from "node:process";

const require = createRequire(import.meta.url);
const esbuild = require(require.resolve("esbuild", { paths: [".", require.resolve("tsx")] }));
const projectOutput = process.argv.includes("--project-output");
mkdirSync("dist", { recursive: true });
const staging = mkdtempSync(resolve("dist", "vercel-"));
const output = join(staging, ".vercel", "output");
const fn = join(output, "functions", "app.func");
const entry = "apps/dashboard/vercel-handler.mjs";
const typescript = dirname(require.resolve("typescript/package.json"));

// A fresh allowlisted build keeps local credentials and fixtures outside the function.
for (const file of [
  "apps/dashboard/landing.html",
  "apps/dashboard/landing.css",
  "apps/dashboard/landing.js",
  "apps/dashboard/docs.html",
  "apps/dashboard/docs.css",
  "apps/dashboard/vendor/gsap.min.js",
  "apps/dashboard/consumer.ts",
  "apps/dashboard/consumer.css",
  "apps/dashboard/dashboard.css",
  "apps/demo-dapp/index.html",
  "apps/demo-dapp/demo.css",
  "apps/demo-dapp/client.ts",
  "apps/extension/popup/tokens.css",
  "apps/extension/README.md",
  "SECURITY.md",
]) {
  const target = join(fn, file);
  mkdirSync(dirname(target), { recursive: true });
  copyFileSync(file, target);
}
for (const file of ["package.json", "lib/typescript.js", "LICENSE.txt", "ThirdPartyNoticeText.txt"]) {
  const target = join(fn, "node_modules", "typescript", file);
  mkdirSync(dirname(target), { recursive: true });
  copyFileSync(join(typescript, file), target);
}
execFileSync(process.execPath, ["scripts/build-web-wallet.mjs", join(fn, "dist", "web-wallet")], {
  stdio: "inherit",
});
esbuild.buildSync({
  entryPoints: ["apps/dashboard/vercel-handler.ts"],
  outfile: join(fn, entry),
  bundle: true,
  platform: "node",
  target: "node22",
  format: "esm",
  external: ["typescript"],
  banner: {
    js: 'import { createRequire as vercelCreateRequire } from "node:module"; const require = vercelCreateRequire(import.meta.url);',
  },
});

function json(file, value) {
  writeFileSync(file, JSON.stringify(value, null, 2) + "\n");
}
json(join(staging, "package.json"), { name: "qorebound", private: true });
json(join(fn, ".vc-config.json"), {
  runtime: "nodejs22.x",
  launcherType: "Nodejs",
  handler: entry,
  shouldAddHelpers: false,
});
json(join(output, "config.json"), {
  version: 3,
  routes: [{ src: "^/(.*)$", dest: "/app?__qorebound_path=/$1" }],
});

if (projectOutput) {
  // The Git build looks for this directory under the project root.
  const destination = resolve(".vercel", "output");
  const previous = join(staging, "previous-output");
  mkdirSync(dirname(destination), { recursive: true });
  let hadPrevious = true;
  try {
    renameSync(destination, previous);
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    hadPrevious = false;
  }
  try {
    renameSync(output, destination);
  } catch (error) {
    if (hadPrevious) renameSync(previous, destination);
    throw error;
  }
  process.stdout.write(destination + "\n");
} else {
  process.stdout.write(staging + "\n");
}
