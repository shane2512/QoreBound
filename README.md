<div align="center">

<img src="docs/images/poster.png" alt="QoreBound: your wallet understands before you sign" width="100%">

# QoreBound

**A post-quantum wallet for AI-agent payments on QoreChain Diana testnet.**
The agent can only ask. Your wallet checks the rule before anything is signed.

[![Built on QoreChain](https://build.qorechain.io/badge/qorebound.svg)](https://build.qorechain.io/p/qorebound)
[![CI](https://github.com/shane2512/QoreBound/actions/workflows/ci.yml/badge.svg)](https://github.com/shane2512/QoreBound/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-f27d46.svg)](LICENSE)
![Network: Diana testnet](https://img.shields.io/badge/network-Diana%20testnet-17302d)
![Status: testnet only](https://img.shields.io/badge/status-testnet%20only-a8cbbd)

[Live demo](https://qorebound.shinc.tech) · [Download extension](https://github.com/shane2512/QoreBound/releases/tag/extension-v0.1.11) · [Quick start](#quick-start) · [How it works](#how-it-works) · [Evidence](#evidence-on-diana-testnet) · [Security](#security-model-and-limits)

</div>

> **Testnet only.** QoreBound has not been independently audited. Use disposable wallets and test QOR.

## Table of contents

1. [The problem](#the-problem)
2. [The solution](#the-solution)
3. [Features](#features)
4. [How it works](#how-it-works)
5. [Beside QoreX](#beside-qorex)
6. [Post-quantum cryptography](#post-quantum-cryptography)
7. [Tech stack](#tech-stack)
8. [Evidence on Diana testnet](#evidence-on-diana-testnet)
9. [Quick start](#quick-start)
10. [Repository layout](#repository-layout)
11. [Security model and limits](#security-model-and-limits)
12. [Roadmap](#roadmap)
13. [Documentation](#documentation)
14. [License and credits](#license-and-credits)

## The problem

AI agents are starting to pay for things. A normal wallet asks one question: *do you want to sign this?* That is the wrong question for an agent.

- A signature only proves a key was used. It cannot tell you whether this exact payment was ever meant.
- Handing an agent a key, or a broad signer, means one bad prompt can move more than you intended.
- The classical keys behind most wallets are what a future quantum computer is expected to break.

## The solution

QoreBound puts the **spending decision before the signing decision**.

1. You give an agent one job: one recipient, a spending ceiling and a ten-minute window.
2. The agent can only *propose*. The wallet decodes the exact transaction and checks it against your rule.
3. Anything outside the rule is blocked before a signature exists.
4. You review and approve in a wallet window. The local vault then signs with Diana's hybrid ECDSA + ML-DSA-87 path.
5. Diana confirms the payment, and an independent verifier can re-check the receipt.

## Features

| Feature | What it does |
| --- | --- |
| Scoped agent capabilities | One recipient, one amount ceiling, ten minutes, single use, bound to the connecting origin |
| Decode before sign | Only a plain native QOR send is accepted. Extra fields, other methods and other assets are rejected |
| Human approval | Every signature needs an explicit approval in an extension window |
| Hybrid post-quantum signing | Native transfers use ECDSA plus ML-DSA-87 through the official QoreChain SDK |
| Local encrypted vault | PBKDF2-SHA-256 (600,000 iterations) and AES-256-GCM. Unlock expires after two minutes |
| Multiple accounts | Create, import, rename and switch accounts, each with its own password |
| Extension and web wallet | Chrome/Edge Manifest V3 extension, plus a browser wallet that signs locally |
| Policy kernel and verifier | A Solidity kernel enforces ERC-20 payment rules. A separate verifier re-checks receipts on Diana |

## How it works

<img src="docs/images/user-flow.png" alt="User flow: set the rule, agent proposes, wallet checks, you review, vault signs, Diana confirms" width="100%">

```mermaid
sequenceDiagram
    participant You
    participant Agent as Agent / dApp
    participant Bridge as Isolated bridge
    participant Worker as Background worker
    participant Vault as Local vault
    participant Diana
    You->>Worker: Create capability (recipient, ceiling, 10 min)
    Agent->>Bridge: Unsigned QOR proposal
    Bridge->>Worker: Origin and frame metadata from the browser
    Worker->>Worker: Decode and check the capability
    Worker-->>You: Review window (amount, recipient, network, fee)
    You->>Worker: Approve
    Worker->>Vault: Sign (ECDSA + ML-DSA-87)
    Vault->>Diana: Broadcast
    Diana-->>You: Confirmed, hybrid signature verified
```

If the proposal names another recipient, exceeds the ceiling, has expired or was already used, it is rejected and nothing is signed.

## Beside QoreX

<img src="docs/images/qorex-comparison.png" alt="QoreX and QoreBound compared, and how to use them together" width="100%">

[QoreX](https://docs.qorechain.io/qorex/) is QoreChain's official non-custodial wallet, with staking, handles and recovery. QoreBound is narrower: a Diana testnet companion for limited agent payments. They are meant to be used together:

1. Keep your main funds in QoreX.
2. Create a separate QoreBound account and fund it with only what an agent may spend.
3. Give each agent a capability with a hard ceiling.

QoreBound is an independent project. It is not affiliated with or endorsed by QoreChain Association.

## Post-quantum cryptography

| Purpose | Algorithm | Standard | Where it is used |
| --- | --- | --- | --- |
| Transaction authorization | ML-DSA-87 alongside ECDSA (hybrid) | FIPS 204 | Native QOR transfers signed through the QoreChain SDK |
| Encrypted requests | ML-KEM-1024 with X25519 (hybrid) | FIPS 203 | QoreSeal envelopes for the encrypted invoice flow |
| Vault at rest | PBKDF2-SHA-256 and AES-256-GCM | NIST / RFC | Local key storage (classical, not post-quantum) |

All primitives come from the official QoreChain packages (`@qorechain/sdk`, `@qorechain/evm`, `@qorechain/qoresign`, `@qorechain/qoreseal`, `@qorechain/pqc`). There is no custom cryptography. Encryption protects a request. Signing authorizes a payment.

## Tech stack

<img src="docs/images/tech-stack.png" alt="Technology stack with official logos" width="100%">

## Evidence on Diana testnet

Recorded transactions on QoreChain Diana (`qorechain-diana`, EVM chain ID 9800). Details are in [deployments/QOREBOUND_WALLET.md](deployments/QOREBOUND_WALLET.md).

| What | Block | Transaction |
| --- | --- | --- |
| ML-DSA key registration | 11,020,146 | [13325BDA…BFF1F](https://explore.qore.network/tx/13325BDAAFDF4E0A7DD54D7DD719F479971E144763D8E12E5BD97354689BFF1F) |
| Native QOR send, hybrid verified | 11,020,215 | [71163ACD…1FF5F](https://explore.qore.network/tx/71163ACD691EFE88115ABE8A81EA9865480401AF82E43E581F9589F90D91FF5F) |
| 0.1 QOR agent payment, hybrid verified | 11,030,810 | [50296663…3739A](https://explore.qore.network/tx/50296663C11D4E606A6DA3BDB1077C626A2CF3C430309E9EBD9D73370F63739A) |
| Contract-enforced BOUNDTEST relay, receipt #4 `VALID` | 11,031,971 | [0xd55e7730…a4c59](https://explore.qore.network/tx/0xd55e7730697e37bb274865c7afdcab7474caa243cf7f8194ef328f0624fa4c59) |

The repository has 100+ TypeScript tests and 26 Foundry tests. See [EVIDENCE.md](EVIDENCE.md) for the claim-to-test map.

## Quick start

### Install the browser extension

1. Download `QoreBound-0.1.11.zip` from the [QoreBound extension release](https://github.com/shane2512/QoreBound/releases/tag/extension-v0.1.11) and extract it to a folder you can keep.
2. Open `chrome://extensions` in Chrome or `edge://extensions` in Edge. Turn on **Developer mode** and click **Load unpacked**.
3. Select the extracted folder containing `manifest.json`. In the browser’s Extensions menu, pin **QoreBound** and click its toolbar icon to open the wallet.

To update an existing unpacked installation, back up your recovery phrase privately, extract the new build into the same folder, then click **Reload** on the extension card. Keep the existing installation to retain its local vault.

### Use the extension wallet

1. Choose **Create wallet** or **Import wallet** using a disposable Diana testnet recovery phrase. Save any new recovery phrase privately and unlock with your wallet password.
2. Open **Receive**, copy your public address, and request test QOR from the [Diana faucet](https://dashboard.qorechain.io/faucet). Return to the popup and select **Refresh wallet**.
3. If prompted, select **Review key registration** and approve the one-time ML-DSA key registration. Check confirmation, then refresh to verify the key before sending.
4. Open **Send**, enter another Diana testnet account’s address and a small amount of test QOR, then select **Review payment**. Verify the recipient, amount, fee, and network before signing.
5. Select **Check confirmation** to see when Diana confirms the transfer. For account management and local agent proposals, see the [extension guide](apps/extension/README.md).

### Develop locally

**Prerequisites:** Node.js 20.16 or newer (tested on 26), pnpm 11.25.0, and Foundry 1.5.1 for the contract tests.

```sh
git clone --recurse-submodules https://github.com/shane2512/QoreBound.git
cd QoreBound
pnpm install --frozen-lockfile
pnpm verify          # typecheck, lint, TypeScript and Foundry tests
```

**Web wallet and landing page**

```sh
npm run dev          # then open http://127.0.0.1:4173/wallet/
```

**Build the browser extension from source**

```sh
npm run extension:build
```

Open `chrome://extensions` (or `edge://extensions`), enable Developer mode, choose **Load unpacked** and select `dist/extension`.

**Try the web wallet’s agent flow:** create a wallet, get test QOR from the [Diana faucet](https://dashboard.qorechain.io/faucet), register your key under **Protection**, then open **Agents**. Set a recipient and a 1 QOR limit, ask for 2 QOR (blocked), then ask for 0.1 QOR (review and sign). The step-by-step script is in [the live demo guide](docs/qorebound-live-demo-guide.md).

Run `pnpm verify --live` to add read-only Diana checks and independently verify the recorded receipts. It needs no wallet credentials.

## Repository layout

```text
apps/extension      MV3 popup, options, background worker, content and in-page bridge
apps/web-wallet     browser wallet worker and storage
apps/dashboard      landing page, wallet server and evidence pages
apps/demo-dapp      the demo agent site
apps/verifier       independent receipt verifier
apps/agent-runtime  bounded proposal engine
packages/vault, policy-engine, transaction-decoder, qorechain-adapter,
         crypto-adapter, policy-types, shared-types, chain-client, config
contracts/          BoundPolicyKernel and ReceiptRegistry (Solidity, Foundry tests)
tests/              unit, integration and attack tests
docs/               specs, audits, status and the images used in this README
```

## Security model and limits

- Keys are generated and kept locally. The extension requests only the `storage` permission plus the Diana REST and EVM hosts.
- The worker restarts locked. The browser reports the sender, tab and frame, and requests are bound to the approved origin.
- Not yet covered: unattended or high-value native payments, native on-chain agent spending rules (open item QB-2) and an independent security audit.
- Testnet tokens have no value. Do not use real funds.

Read [SECURITY.md](SECURITY.md) and the [threat model](THREAT_MODEL.md). Report vulnerabilities as described there.

## Roadmap

These are **design targets, not shipped features**:

- On-chain spending rules for unattended payments, using QoreChain's native smart-account limits.
- Stronger recovery controls.
- Cross-chain spending policies.

## Documentation

[Architecture](ARCHITECTURE.md) · [Evidence](EVIDENCE.md) · [Deployments](DEPLOYMENTS.md) · [Threat model](THREAT_MODEL.md) · [Security](SECURITY.md) · [SDK availability](docs/SDK_AVAILABILITY.md) · [Phase status](docs/PHASE_STATUS.md) · [Submission brief](docs/SUBMISSION.md) · [AI usage](AI_USAGE.md) · [Blockers](BLOCKERS.md)

## License and credits

QoreBound is released under the [MIT License](LICENSE). See [CREDITS.md](CREDITS.md) for full attributions.

- The wallet's visual design was **inspired by [Slush](https://slush.app)**, the Sui wallet by Mysten Labs. QoreBound is independent and is not affiliated with or endorsed by Mysten Labs.
- Built on the official [QoreChain](https://qorechain.io) SDK and reference kits. [QoreX](https://docs.qorechain.io/qorex/) is QoreChain's wallet.
- Technology logos belong to their respective owners and appear only to identify the technologies used.
