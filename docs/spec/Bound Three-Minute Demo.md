# QoreBound Independent Wallet Demo

## Core message

> QoreBound is a wallet that understands what is happening before it signs. It lets an AI agent help with payments without giving the agent unrestricted control.

## 0:00–0:20 — Create the wallet

Show the QoreBound browser extension onboarding.

Say:

> This is an independent QoreChain wallet. The testnet keys are created and encrypted locally. QoreBound is not forwarding this signing flow to another wallet.

Show the testnet badge and post-quantum account status.

## 0:20–0:40 — Receive and view funds

Show the receive address or QR code, then the real testnet balance. Keep raw addresses in an expandable details area, not as the main consumer experience.

## 0:40–1:00 — Create an agent permission

Create:

```text
Agent: Bill Assistant
Recipient: ABC Electricity
Maximum: 3,000
Monthly budget: 8,000
Expiry: 30 days
Ask for approval above: 2,000
```

Say:

> The agent gets a narrow capability, not the private key. The wallet enforces this capability before signing.

## 1:00–1:25 — Valid payment request

Use the demo dApp or agent runtime to submit a valid payment request. QoreBound decodes it into:

```text
Pay ABC Electricity
Amount: 1,860
Network: QoreChain testnet
Rule match: Yes
Risk: Low
```

Show the post-quantum signing status and approve the real testnet transaction.

## 1:25–1:45 — Receipt verification

Show the confirmed transaction and independent receipt:

```text
Transaction: CONFIRMED
Recipient: VALID
Amount: VALID
Agent permission: VALID
Post-quantum authorization: VALID
Receipt: VERIFIED
```

## 1:45–2:30 — Attack the wallet

Mutate the request before signing:

```text
Approved recipient: ABC Electricity
Requested recipient: Unknown wallet

Allowed amount: 3,000
Requested amount: 18,600
```

Show:

```text
BLOCKED BEFORE SIGNING
No transaction was signed.
No funds moved.
Reason: recipient and amount are outside the agent permission.
```

Also show replay and expired-capability rejection if time permits.

## 2:30–2:50 — Explain the architecture

Show:

```text
Local encrypted vault
        ↓
Transaction decoder
        ↓
Agent capability and safety firewall
        ↓
Official QoreChain post-quantum signer
        ↓
Verified receipt
```

Say:

> The AI can propose. QoreBound decides whether the request is allowed. The wallet signs only after the safety checks pass.

## 2:50–3:00 — Close

Show the repository, verification command and real testnet evidence.

Final line:

> QoreBound does not ask users to blindly trust an AI agent. It gives the agent limited authority, explains every request and stops the transaction when the boundary is crossed.

## Demo rules

- Never show a fake balance or fake transaction hash in live mode.
- Clearly label local simulation and recorded evidence.
- Use disposable testnet keys and funds only.
- Do not claim audited or production-ready custody.
- Keep the blocked attack as the memorable moment.
