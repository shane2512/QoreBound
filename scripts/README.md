# Bound testnet scripts

Run these from the repository root in a terminal with access to the official
Diana endpoints. The commands read the disposable owner mnemonic from the
git-ignored `.env` and print only public addresses and transaction evidence.

## Phase 3 policy kernel

Complete the Phase 2 key registration first. The Diana faucet owner needs
testnet QOR for fees. The script uses fUSD when the ERC-20 contract reports
at least 1 fUSD in the owner's EVM account. Otherwise it deploys a fixed-supply
`BOUNDTEST` ERC-20, which has no monetary value. The fUSD contract address
comes from the [official hackathon FAQ](https://build.qorechain.io/faq).

```powershell
forge build --root contracts
pnpm.cmd --config.verify-deps-before-run=false phase3:deploy
```

Save the deployment hash and the kernel and registry addresses. The deployment
opens a one-transaction window capped at 2 testnet QOR in gas fees. Contract
creation requires an unrestricted target list, so the window limits the
transaction count, lifetime and value instead. [QoreChain window reference](https://docs.qorechain.io/developer-guide/evm-window-reference/)

```powershell
$boundDeployHash = Read-Host "Paste the 0x-prefixed deployment transaction hash"
pnpm.cmd --config.verify-deps-before-run=false phase3:prove $boundDeployHash
```

The proof checks the deployment's sender and bytecode, creates one policy,
grants the kernel an allowance for exactly one test token, simulates four policy rejections,
and submits one ML-DSA-87-authorized payment. It confirms the payment after
checking the on-chain payment and receipt events and the exact recipient
balance change. The disposable Phase 3 owner also signs the test intent, and
the recipient is the next address derived from that wallet.

The proof opens a separate window capped at three transactions, 200 blocks,
2 testnet QOR in gas fees and the two contract targets. If a stage fails
after printing a transaction link, inspect that transaction before retrying.
If `BOUNDTEST` was deployed and the payment never executed, pass its deployment
hash as the second argument to `phase3:prove` to reuse that token.

## Phase 6 live agent proof

Use the regular PowerShell where the Phase 3 transaction worked. The proof
reuses the existing kernel, enrolls the disposable owner's ML-KEM-1024 key if
missing, and seals a test invoice locally. That wallet serves as the owner,
agent, and relayer for this proof. The chain sees policy setup and one agent
submission in separate EVM windows. If the official fUSD contract has
insufficient balance, the proof deploys its own valueless BOUNDTEST token.

```powershell
Set-Location D:\Bound
forge build --root contracts
pnpm.cmd --config.verify-deps-before-run=false phase6:prove 0xf00b7323ab30f44e01d7f41c555ab6991760f9dcdc0725087e9149e5868f1860
```

Return the proof's final output, including the EVM hash, block and receipt ID.
If it fails after submitting a payment, check that transaction before retrying.
If only the BOUNDTEST deployment succeeded, pass its EVM deployment hash as the
second argument to reuse it.

## Phase 8 negative authorization proof

Generate a disposable wallet with `pnpm phase8:account` if `.env.phase8`
does not exist. Fund its public Cosmos address at the Diana testnet faucet.
The proof registers the necessary keys and uses the existing kernel with an
isolated BOUNDTEST token.

```powershell
Set-Location D:\Bound
forge build --root contracts
pnpm.cmd --config.verify-deps-before-run=false phase8:prove
```

Look for all eight kernel rejection checks, the memo check and the verified
payment receipt. The kernel rejections are read-only calls. If the proof stops
after deploying the token but before payment, append its deployment EVM hash to
`phase8:prove` to reuse it. If a payment was submitted, inspect that transaction
before rerunning.

## Record the phase commits

Use the same regular terminal after the live proof evidence has been recorded.
The script preserves the existing history and groups the current workspace work
into two commits per phase for Phases 2–6. It stages only listed project paths
and stops if it finds unexpected changes. It does not push to a remote.

```powershell
node scripts/commit-phases.mjs --plan
node scripts/commit-phases.mjs
```
