# Bound Three-Minute Demo

## Core message

An AI agent can act autonomously, but its authority is narrow, encrypted and independently verifiable—even when its classical key is stolen.

## 0:00–0:15 — The problem

Show a simple statement:

> AI agents can automate payments, but an unrestricted agent key is a company-wide single point of failure.

Show the Bound policy screen.

## 0:15–0:35 — Create a policy

Set:

- approved supplier,
- maximum 8,000 fUSD,
- one execution,
- 10-minute expiry,
- post-quantum authorization required.

Show the policy hash and QoreChain testnet address.

## 0:35–0:55 — Encrypt the request

Enter a confidential purchase request. Show:

- plaintext present only in browser,
- ML-KEM-1024 status,
- ciphertext commitment,
- recipient key binding.

Say:

> The agent does not receive an unrestricted plaintext document or wallet key.

## 0:55–1:20 — Autonomous valid payment

Let the agent parse the request and create a structured intent. Show the policy checks passing. Submit the real testnet transaction. Open the explorer link.

## 1:20–1:40 — Independent verification

Run the verifier. Show:

```text
Policy hash: VALID
Request commitment: VALID
Post-quantum authorization: VALID
Transaction: CONFIRMED
Receipt: VALID
```

## 1:40–2:30 — Attack laboratory

Reveal the disposable classical key or switch to simulated compromise mode. Attempt:

1. change recipient to attacker address,
2. increase amount above the limit,
3. replay the valid intent,
4. submit after expiry.

Show every rejection with a reason code and, where possible, an on-chain trace.

Headline result:

```text
Classical key compromised: YES
Unauthorized transfer: 0
Private invoice exposed: 0
Valid protected payment: still works
```

## 2:30–2:50 — Why it matters

Show the architecture: encrypted input, agent proposal, policy kernel, receipt verifier.

Say:

> We are not proving that an AI always reasons correctly. We are proving that incorrect or compromised behavior cannot exceed the authority granted on-chain.

## 2:50–3:00 — Close

Show repository, verification command and testnet evidence.

Final line:

> Bound turns autonomous action into accountable action.

## Demo rules

- Use no fake transaction hashes.
- Keep a recorded backup of the live flow.
- If a network step fails, show the failure honestly and use a pre-recorded real transaction trace.
- Do not spend more than 20 seconds explaining cryptographic theory.
- Spend the most time on the attack and independent verification.
