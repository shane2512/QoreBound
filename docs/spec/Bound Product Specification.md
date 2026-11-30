# QoreBound Product Specification

## Authoritative direction

The authoritative product specification is [WALLET_PRODUCT_SPEC.md](WALLET_PRODUCT_SPEC.md). QoreBound is now an independent, consumer-first, QoreChain-first browser-extension wallet with an encrypted local vault, official post-quantum signing, a transaction firewall and bounded AI-agent permissions.

The earlier invoice-dashboard concept is retained only as the hero use case: an agent can request an electricity-bill payment, but QoreBound must check the recipient, amount, asset, expiry and permission before signing.

## Migration rule

Existing implementation work may be reused only when it supports the independent-wallet boundary. Dashboard components should be moved into wallet popup or options screens. Agent components must become proposal and capability components. Any path that gives an agent direct unrestricted wallet access must be removed or refactored.

## Primary consumer flow

A user creates or imports a disposable QoreChain testnet wallet, receives QOR, creates a bill-agent permission, reviews a decoded payment request, signs a valid request and observes QoreBound block a mutated recipient or over-limit amount before signing.

## Authority model

The user’s local encrypted vault is the signing boundary. The transaction firewall and agent capability engine make the decision about whether a request is eligible for signing. The AI model can propose or explain; it cannot approve its own action.

For full product requirements, use `WALLET_PRODUCT_SPEC.md`. For the extension screen specification, use `WALLET_UI_PROMPT.md`.
