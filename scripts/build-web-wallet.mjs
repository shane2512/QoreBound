import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import process from "node:process";
import { gzipSync } from "node:zlib";

const require = createRequire(import.meta.url);
const esbuild = require(require.resolve("esbuild", { paths: [".", require.resolve("tsx")] }));
const output = process.argv[2] ?? "dist/web-wallet";
const popup = "apps/extension/popup";

mkdirSync(output, { recursive: true });
const build = esbuild.buildSync({
  entryPoints: { index: `${popup}/index.ts`, worker: "apps/web-wallet/worker.ts" },
  outdir: output,
  bundle: true,
  format: "esm",
  platform: "browser",
  target: "chrome102",
  minify: true,
  splitting: true,
  chunkNames: "chunks/[hash]",
  metafile: true,
});
for (const file of Object.keys(build.metafile.outputs))
  if (file.endsWith(".js")) writeFileSync(file + ".gz", gzipSync(readFileSync(file), { level: 9 }));

const page = readFileSync(`${popup}/index.html`, "utf8").replace(
  '<html lang="en">',
  '<html lang="en" data-wallet="web">',
);
writeFileSync(`${output}/index.html`, page);
for (const file of ["wallet.css", "tokens.css"])
  copyFileSync(`${popup}/${file}`, `${output}/${file}`);
copyFileSync(`${popup}/vendor/LICENSE`, `${output}/qr-license.txt`);
