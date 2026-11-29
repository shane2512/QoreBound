import { execFileSync } from "node:child_process";
import console from "node:console";
import { readFileSync } from "node:fs";
import process from "node:process";
import { fileURLToPath, URL } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const base = "8e5d300";
const plan = [
  [
    "fix(phase2): make Diana connection checks reproducible",
    [
      "packages/chain-client/src/index.ts",
      "packages/chain-client/test/connect.test.ts",
      "scripts/phase2-connect-tx.ts",
      "tests/integration/chain-connection.test.ts",
    ],
  ],
  [
    "docs(phase2): record hybrid transfer and add network status view",
    [
      "deployments/PHASE2_TX.md",
      "apps/dashboard/network.ts",
      "tests/unit/dashboard-network.test.ts",
    ],
  ],
  [
    "feat(phase3): enforce signed intents and anchor policy receipts",
    [
      ".gitmodules",
      "contracts/lib/forge-std",
      "contracts/.gitignore",
      "contracts/foundry.lock",
      "contracts/foundry.toml",
      "contracts/README.md",
      "contracts/src/BoundPolicyKernel.sol",
      "contracts/src/IQorePQC.sol",
      "contracts/src/ReceiptRegistry.sol",
      "ARCHITECTURE.md",
      "packages/policy-types/src/canonical.ts",
      "packages/policy-types/src/index.ts",
      "packages/policy-types/src/intent.ts",
      "packages/policy-types/src/onchain.ts",
      "packages/policy-types/src/policy.ts",
      "packages/policy-types/src/receipt.ts",
      "packages/policy-types/test/canonical.test.ts",
    ],
  ],
  [
    "test(phase3): cover kernel rejection cases and record Diana payment",
    [
      "contracts/src/Phase3TestToken.sol",
      "contracts/test/BoundPolicyKernel.t.sol",
      "deployments/PHASE3.md",
    ],
  ],
  [
    "feat(phase4): add official ML-DSA and QoreSeal adapters",
    [
      "packages/crypto-adapter/package.json",
      "packages/crypto-adapter/tsconfig.json",
      "packages/crypto-adapter/src/index.ts",
      "packages/crypto-adapter/src/envelope.ts",
      "packages/policy-types/package.json",
      "pnpm-lock.yaml",
      "pnpm-workspace.yaml",
    ],
  ],
  [
    "test(phase4): verify intent signatures and recipient-bound encryption",
    [
      "packages/crypto-adapter/README.md",
      "packages/crypto-adapter/test/envelope.test.ts",
      "packages/crypto-adapter/test/intent.test.ts",
      "packages/crypto-adapter/test/recipient-fixture.ts",
    ],
  ],
  [
    "feat(phase5): seal requests locally and store ciphertext by commitment",
    [
      "apps/dashboard/confidential-client.ts",
      "apps/dashboard/request-store.ts",
      "apps/dashboard/request-wire.ts",
      "apps/dashboard/server.ts",
    ],
  ],
  [
    "test(phase5): prove the ciphertext-only request boundary",
    ["packages/crypto-adapter/test/confidential-flow.test.ts", "apps/dashboard/README.md"],
  ],
  [
    "feat(phase6): enforce agent policy and add a scoped Diana proof",
    [
      "apps/agent-runtime/runtime.ts",
      "apps/agent-runtime/diana.ts",
      "packages/policy-types/src/kernel-abi.ts",
      "scripts/phase3-testnet.ts",
      "packages/crypto-adapter/src/testnet-recipient.ts",
      "package.json",
    ],
  ],
  [
    "test(phase6): cover agent boundaries and record verification status",
    [
      "apps/agent-runtime/README.md",
      "packages/crypto-adapter/test/agent-runtime.test.ts",
      "packages/crypto-adapter/test/testnet-recipient.test.ts",
      "BLOCKERS.md",
      "README.md",
      "HANDOFF.md",
      "docs/PHASE_STATUS.md",
      "deployments/PHASE6.md",
      "scripts/README.md",
      "scripts/commit-phases.mjs",
    ],
  ],
];

function git(...args) {
  return execFileSync("git", args, { cwd: root, encoding: "utf8" });
}

function changedPaths() {
  return git(
    "status",
    "--porcelain=v1",
    "-z",
    "--no-renames",
    "--untracked-files=all",
    "--ignore-submodules=dirty",
  )
    .split("\0")
    .filter(Boolean)
    .map((line) => line.slice(3));
}

const history = git("log", "--first-parent", "--reverse", "--format=%s", `${base}..HEAD`)
  .trimEnd()
  .split("\n")
  .filter(Boolean);
if (
  git("merge-base", base, "HEAD").trim() !== git("rev-parse", base).trim() ||
  history.length > plan.length ||
  history.some((subject, i) => subject !== plan[i][0])
) {
  throw new Error("The branch has diverged from this commit plan. Review history before staging.");
}
const remaining = plan.slice(history.length);
const allowed = new Set(remaining.flatMap(([, paths]) => paths));
// The independent verifier is a separate phase still awaiting its live proof.
const deferred = new Set([
  "apps/verifier/README.md",
  "apps/verifier/verify-receipt.ts",
  "scripts/phase7-verify.ts",
  "tests/unit/receipt-verifier.test.ts",
]);
const otherPaths = changedPaths().filter((path) => !allowed.has(path) && !deferred.has(path));
if (otherPaths.length) throw new Error(`Review unplanned changes first: ${otherPaths.join(", ")}`);

if (process.argv.includes("--plan")) {
  for (const [message, paths] of remaining) console.log(message, "\n  " + paths.join("\n  "));
} else if (remaining.length) {
  git("check-ignore", "--quiet", "--", ".env");
  if (git("ls-files", "--", ".env").trim()) throw new Error("The .env file is tracked.");
  if (allowed.has("contracts/lib/forge-std")) {
    const lock = JSON.parse(
      readFileSync(new URL("../contracts/foundry.lock", import.meta.url), "utf8"),
    );
    const pinned = Object.values(lock)[0]?.tag?.rev;
    const submoduleHead = git("-C", "contracts/lib/forge-std", "rev-parse", "HEAD").trim();
    if (
      submoduleHead !== pinned ||
      git("-C", "contracts/lib/forge-std", "status", "--porcelain").trim()
    )
      throw new Error(
        "forge-std must be clean and match contracts/foundry.lock before committing.",
      );
  }
  for (const [message, paths] of remaining) {
    const dirty = new Set(changedPaths());
    const files = paths.filter((path) => dirty.has(path));
    if (!files.length) throw new Error(`No changes for planned commit: ${message}`);
    git("add", "--", ...files);
    git("-c", "core.safecrlf=false", "diff", "--cached", "--check", "--", ...files);
    const staged = git("diff", "--cached", "--name-only", "-z").split("\0").filter(Boolean);
    const filesSet = new Set(files);
    const hasOtherStagedFiles = staged.some((path) => !filesSet.has(path));
    const args = hasOtherStagedFiles ? ["--only", "-m", message, "--", ...files] : ["-m", message];
    console.log(git("commit", ...args).trim());
  }
  if (changedPaths().some((path) => !deferred.has(path)))
    throw new Error("Uncommitted changes remain in the commit plan. Review git status.");
} else {
  console.log("The planned phase commits already exist.");
}
