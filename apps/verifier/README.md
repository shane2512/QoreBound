# Independent receipt verifier

Run from a clean terminal with Diana EVM RPC access. The verifier uses the
known Bound kernel deployment and public chain data. It requires no wallet,
environment file or agent process.

```powershell
pnpm.cmd --config.verify-deps-before-run=false exec tsx scripts/phase7-verify.ts 0xe2de14922d77bb6453f7a63a16e29041a2f44a8b944793a84601ac7785cc9fd5
```

Pass a JSON file as the optional second argument to compare an exported receipt
with chain evidence. The verifier decodes the submitted intent, recomputes its
digest and matches the registry event, the stored anchor and the kernel's
payment or rejection event. It uses the confirmed block time and height.
The configured kernel is trusted to enforce the on-chain authorization rules.

- `VALID` means the supplied evidence matches a confirmed receipt. Its outcome
  is either `EXECUTED` or `REJECTED`, and a rejection includes its reason code.
- `INVALID` means available evidence conflicts with the claim or deployment.
- `INCOMPLETE_EVIDENCE` means the verifier could not establish the result from
  the available transaction, block, logs or registry.

The CLI prints canonical receipt JSON when verification succeeds. Its export
hash commits to the JSON, including the EVM transaction ID. The on-chain
commitment covers the registry's evaluation and block fields.
