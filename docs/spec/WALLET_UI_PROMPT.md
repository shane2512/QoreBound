# QoreBound Wallet UI Prompt

Build QoreBound as a polished consumer wallet browser extension, not a developer dashboard. The user should understand what is happening before seeing any cryptography or blockchain terminology.

## Visual personality

Calm, premium and trustworthy. Use generous spacing, rounded cards, strong typography, one clear accent color, amber for review and red only for blocked actions. Avoid hacker aesthetics, matrix backgrounds, excessive neon gradients, dense charts and generic chatbot styling.

## Core navigation

Popup navigation:

- Home
- Send
- Receive
- Activity
- Agents
- Protection
- Settings

The primary action is `Send` or `Create agent permission`, not `Connect wallet` or `Deploy contract`.

## Required screens

### Welcome

Headline: `A wallet that understands before it signs.`

Explain in three lines:

- Your keys stay on this device.
- Every request is explained before signing.
- Agents can act only within your rules.

Buttons: `Create wallet`, `Import wallet`, `Try demo mode`.

### Create or import wallet

Use a short, calm setup flow. Label testnet clearly. Explain recovery without pretending the prototype has production-grade recovery.

### Home

Show balance, network, account protection, active agent permissions, recent activity and a prominent send button. Keep the address and technical identifiers in expandable details.

### Send

Ask for recipient, amount and asset. Show friendly contact name plus shortened address. Show fee, network and post-quantum signing status before confirmation.

### Receive

Show QR code, address, copy button and testnet warning. Include a simple explanation of how to verify the address.

### Transaction approval

Use a large summary:

```text
You are sending
250 QOR
To Alex
Network QoreChain testnet
Fee 0.02 QOR
```

Below it show checks:

```text
Recipient matches contact
Amount within your limit
No unlimited approval
Post-quantum signing available
```

For a contract call, explain the action in normal language. If the request cannot be decoded, do not show a misleading approve button.

### Agent permissions

Use consumer controls:

```text
Allow Bill Agent
Pay Electricity Provider
Up to ₹3,000 per payment
Up to ₹8,000 per month
Valid for 30 days
Ask me above ₹2,000
```

Show what the agent cannot do. Include pause, revoke and edit actions.

### Blocked request

Headline: `Blocked before signing`.

Show the changed fields side by side:

```text
Approved recipient: ABC Electricity
Requested recipient: Unknown wallet

Your limit: ₹3,000
Requested: ₹18,600
```

Explain: `No transaction was signed and no funds moved.`

### Activity

Use simple rows for completed, pending, failed and blocked actions. Include verified receipts and explorer links only when real.

### Protection center

Show recipient protection, spending limits, agent permissions, replay protection, connected sites and post-quantum status. Put policy IDs and hashes behind technical details.

### Settings

Include lock wallet, change password, recovery guidance, connected sites, permissions, export evidence and pause all agent permissions.

## UX rules

- Mobile-sized popup first; responsive options page for advanced settings.
- No hidden critical details behind hover.
- Minimum 44px touch targets.
- WCAG AA contrast.
- Keyboard accessible.
- Respect reduced motion.
- Use plain-language error recovery.
- Show whether a state is live, simulated or recorded evidence.
- Never show a fake success state in live mode.

## Judge mode

Add a clearly marked `Demo mode` that shows:

1. wallet creation,
2. post-quantum status,
3. agent permission,
4. valid bill payment,
5. real testnet confirmation when configured,
6. mutated recipient and amount,
7. blocked request before signing,
8. independent receipt verification.

The memorable visual should be:

```text
Agent request changed
Boundaries still held
Transaction not signed
Funds not moved
```

## UI acceptance criteria

A first-time user must be able to create a testnet wallet, understand the balance, create an agent permission, inspect a transaction and understand a blocked request without knowing what a smart contract or nonce is. An advanced user must be able to open technical details and verify the evidence.
