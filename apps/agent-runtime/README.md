# Bounded agent runtime

`proposePayment` runs inside the approved recipient client. It opens the
stored request, reads the structured invoice, and compares the sender's
requested recipient, asset, amount and expiry with a trusted policy snapshot
and supplier configuration. The memo never enters the intent or tool selection.
The recipient key in the encrypted request must belong to the policy's agent.

`executeProposal` exposes two modes. Mock mode returns `SIMULATED` with the
intent hash and no transaction. Testnet mode needs public and wallet clients
on Diana, the agent's ML-DSA-87 signer, a configured kernel, and an open relayer
window scoped to one submission at that kernel. It sends only the kernel's
`submit` call. The window must be at most 200 blocks and 2 QOR.
The runtime reads the receipt anchor and checks the payment log before
returning an executed outcome. The on-chain kernel checks the current policy
and consumes the nonce.

The testnet submission path passed with a live KEM recipient and scoped
relayer. Offline tests use real encryption and registry response fixtures.
[Diana proof](../../deployments/PHASE6.md)
