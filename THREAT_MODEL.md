# Bound threat model

Bound protects the policy-controlled payment path on Diana. The owner
configures the policy and token allowance. The agent proposes an intent, the
kernel checks authorization and spending constraints, and the independent
verifier checks the resulting public chain evidence.

| Threat                                                                 | Control and evidence                                                                                                                                           |
| ---------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| An agent proposes a different supplier, amount or token                | The kernel compares the intent against the bound policy. Phase 8 reproduced all three rejections.                                                              |
| An intent is altered, expired, or reused                               | The kernel checks signed fields, validity bounds and nonce state. Phase 8 reproduced the corresponding rejections.                                             |
| A classical signing key is exposed                                     | The protected payment requires ML-DSA-87 authorization. Phase 8 used an ECDSA-only signature in a disposable-wallet read-only call and recorded the rejection. |
| An invoice memo contains instructions                                  | The proposal engine reads the structured invoice and leaves the memo out of policy decisions and tool selection.                                               |
| The request store is inspected                                         | The request API stores encrypted payloads and commitments. The approved recipient handles plaintext locally.                                                   |
| An application fabricates a receipt                                    | The verifier recomputes the commitments and checks the configured contract, confirmed block, events and registry through Diana RPC.                            |
| A dApp requests a route to wallet signing or reuses an approval        | The extension validates message sender and origin. The signing routes require a trusted wallet context and consume explicit approval once.                     |
| A relay request changes the target or exposes extra spending authority | The wallet checks the exact kernel and test-token bytecode, simulates the signed intent and caps the native EVM window to one transaction to the kernel.       |

## Security limits

- The design assumes trusted contract deployment configuration, correct chain
  execution and a trustworthy RPC response. The verifier relies on the
  configured Diana kernel and has no embedded light client.
- A compromised owner can change the authority it grants. Exposure of the PQ
  key or seed material can authorize intents within the allowed policy.
  Compromise of an endpoint with decryption keys can expose its plaintext.
- Recipient and asset addresses, approved amounts and receipt fields are
  public on-chain. Encrypted requests also reveal ciphertext size and timing.
- The request store is in memory. Delivery, durability and availability depend
  on the running process.
- The test token and disposable wallets are for Diana only. The documented
  tests establish the listed cases. Production deployment and an independent
  security audit remain outside these results.
- The browser, operating system and the user approving a request are trusted.
  Native QOR proposals require explicit wallet approval. The lifetime
  budgets in this proof are enforced by the ERC-20 kernel.

[Evidence and test coverage](EVIDENCE.md)
