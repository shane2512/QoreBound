# QoreBound Wallet Product Specification

## Product identity

**QoreBound — a wallet that understands what is happening before it signs.**

## Consumer promise

QoreBound keeps keys on the user’s device, explains every request and stops an AI agent or dApp from exceeding the user’s rules.

## Product boundaries

QoreBound is an independent QoreChain-first wallet for the hackathon. It is not a QoreX wrapper and does not modify QoreX internals. QoreX may be used for interoperability testing and protocol reference. QoreBound owns its local vault, UI, policy engine and signing path.

The hackathon version should support the QoreChain native lane and testnet first. It should not pretend to be a production multi-chain replacement.

## Primary user

A normal user who wants to hold QOR, connect to dApps and let an AI assistant handle repetitive payments without giving the assistant unrestricted control of the wallet.

## Core experience

1. Create or import a disposable testnet wallet.
2. Unlock the local encrypted vault.
3. View balance and receive address.
4. Create an agent permission such as “pay my electricity provider up to ₹3,000 per month.”
5. Receive a payment request from an agent or demo dApp.
6. See a plain-language explanation and safety result.
7. Approve a permitted request or watch QoreBound block it.
8. Verify the final receipt.

## Agent permission fields

- Permission name.
- Agent identifier.
- Allowed action.
- Allowed recipient or target.
- Allowed asset.
- Maximum amount per action.
- Total budget.
- Execution count.
- Start time.
- Expiry time.
- Approval threshold.
- Required post-quantum authorization.
- Revocation status.

## Wallet features

### Onboarding

Create wallet, import wallet, set password, display recovery warning, confirm testnet mode and show post-quantum key status.

### Home

Display balance, protected-account status, active agent permissions, recent activity, upcoming automation and a prominent “Send” or “Create permission” action.

### Send and receive

Support QOR send and receive, QR code, address book, recipient confirmation, fee preview, network confirmation and transaction status.

### Transaction preview

Decode every supported request into recipient, amount, asset, target, fee, network, permission and risk. Refuse to sign an unsupported or undecodable request.

### dApp connections

Show origin before connection. Store approvals locally. Provide per-origin revocation. Never silently approve a new site.

### Protection center

Show recipient protection, amount protection, agent permissions, replay protection, post-quantum signing and connected sites.

### Activity and receipts

Display completed, blocked, pending and failed actions. Never call a receipt verified unless the independent verifier passes.

## Product differentiator

A normal wallet asks the user whether to sign. QoreBound explains what is happening and checks whether the request is allowed before signing.

## Hackathon hero story

A bill agent is allowed to pay one provider below a limit. It creates a valid request, QoreBound signs it with the official post-quantum path, and the payment confirms. The request is then mutated to change the recipient and amount. QoreBound blocks it before signing and shows the exact reason.
