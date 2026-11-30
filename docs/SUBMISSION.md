# Bound submission brief

**Category:** Post-Quantum AI Agents  
**Network:** QoreChain Diana, EVM chain ID 9800

Bound accepts sealed supplier payment requests and builds structured payment
intents. A QoreChain EVM contract applies recipient, asset, amount, expiry and
authorization rules before moving test tokens. Diana confirmed one authorized
payment in the disposable-wallet drill, and the independent verifier returned
VALID for its receipt. The dashboard exposes the payment trace and a labeled
replay of the eight recorded read-only rejection cases.

## Category evidence

| Published criterion                            | Bound evidence                                                                                                                                                                                                                                |
| ---------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Scoped EVM window                              | The Phase 8 run submitted the payment through a native hybrid-authorized window. [Window transaction](https://explore.qore.network/tx/F90D0EB9F68F21C2BB11581016F9C71E3E061D83CCB8DBBC55FA0AA1E7875316)                                       |
| Transaction, value, duration and target limits | The proof opens a 200-block payment window and checks that it is live, permits one transaction, caps value including fees at 2,000,000 uqor, and allows the deployed kernel as its target. [Diana proof script](../scripts/phase3-testnet.ts) |
| Smart-account spending rules                   | The EVM policy kernel enforces allowance-backed ERC-20 spending. A separate proof using the native abstract-account spending-rule module has not been run. [Kernel architecture](../ARCHITECTURE.md)                                          |
| Authenticated messaging                        | QoreSeal request encryption uses a registered ML-KEM-1024 recipient and an authenticated recipient card. The recipient opens the request locally with its original binding. [Evidence](../EVIDENCE.md)                                        |

[Official category criteria](https://build.qorechain.io/prizes) · [Official submission rules](https://build.qorechain.io/rules)

## Deployment and replay

- Kernel and registry addresses are in [Deployments](../DEPLOYMENTS.md).
- Receipt 3 is in [Diana block 11014708](https://explore.qore.network/block/11014708).
- [Judge walkthrough](../apps/dashboard/README.md) includes the read-only live check.
- [Three-minute demo](spec/DEMO_SCRIPT.md) uses the dashboard and the same receipt.
- [AI usage](../AI_USAGE.md) records generated work and operator verification.
- [Featured image](bound-cover.png) is ready to upload.

## Release evidence still needed

- Public GitHub repository URL and final commit SHA, including a clean CI or evaluator run on that revision.
- Viewable demo URL and a backup recording of at most three minutes.
- Confirmation of how the published smart-account criterion applies to Bound's EVM kernel.

The judge dashboard presents the historical Diana walkthrough. The consumer
frontend uses QoreX for approvals, policy creation, revocation and payment
submission. The local agent CLI seals bills and signs proposals. A funded
wallet run of this new browser path is pending. The previously confirmed
payment used the proof CLI.
