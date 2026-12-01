# QoreBound UI audit

## Follow-up verification

The findings below describe the baseline before the fixes. The follow-up run
rendered the same 46 states. The seven intercepted taps no longer reproduced
at 320 CSS px. The carousel stayed on its initial slide past its old autoplay
interval and advanced when tapped. Public demo links now lead to the wallet's
Agents screen. The startup worker and its static imports total about 9.4 KB
uncompressed. The signing code loads on demand, and the server negotiates gzip
and caches content-hashed chunks. The judge dashboard, payments dashboard,
network status, demo, and wallet now share their core state tokens.

## Implementation integrity

**Manual verdict: Pass, with release issues.** The landing page, extension, and browser wallet share a recognizable visual system and expose Diana-specific transaction and agent controls. The two wallet builds share their UI. Public demo navigation, constrained popup sizing, and the look of the separate Bound tools still need work.

The Impeccable engine could not start because its cache was unavailable. The scores are manual. Evidence comes from the checked-out source, built assets, and Chromium screenshots and interaction checks. No product files were changed.

## Audit health score

| Dimension | Score | Evidence |
|---|---:|---|
| Accessibility | 2/4 | Native labels and dialogs are present. The landing page starts motion without a persistent pause control. Small evidence-page controls merit spacing checks. |
| Performance | 2/4 | The wallet starts a 3.19 MB worker. The landing page runs repeating animations and performs geometry reads in its scroll callback. |
| Theming | 2/4 | The wallet and landing page use tokens. The consumer dashboard, evidence pages, and demo differ in palette and token use. |
| Responsive design | 3/4 | The browser wallet fits at 320 CSS px in the sampled states. The popup stylesheet overflows a 320 px constrained viewport and blocks some taps there. |
| Implementation integrity | 3/4 | Native and web wallet tasks are recognizable and coherent. Extension-only demo actions need clear routing. |
| **Total** | **12/20** | **Acceptable. Address the major issues before shipping.** |

## Coverage

The review produced 46 rendered captures. It included narrow layouts at 320 CSS px, the popup at 390 px, and the desktop landing page at 1440 px. Chromium synthesized touch taps on the narrow layouts. The wallet and chain responses used fixtures. Live transactions, physical devices, screen readers, and other browser engines were outside this run. The findings do not establish WCAG conformance.

| Surface | States checked |
|---|---|
| Landing | Intro, blocked example, setup dialog |
| Wallet onboarding | Welcome, create, import, backup, lock and unlock |
| Wallet operations | Home, receive and address, send recipient and amount, review, final signing confirmation, transaction receipts |
| Wallet settings | Activity, Agents and proposal forms, Protection, Settings, account list and add form, password prompt for recovery |
| Extension approval | Site access and incoming payment review |
| Auxiliary pages | Agent demo, QoreX payments entry, judge walkthrough, evidence verifier unavailable state, network healthy and unavailable fixtures |

## Findings

### P1 · The public demo requires a local extension origin

The landing page links to the demo without identifying the local dependency in the main call to action. At a public origin, the demo declines the request and sends visitors to `http://127.0.0.1:4173/demo-dapp`. That points to each visitor's own device. The main browser-wallet link works independently. Send public visitors to the in-wallet agent demo, and reserve the local entry point for the unpacked extension setup.

**Location** [Landing CTA](../apps/dashboard/landing.html#L72), [demo origin check](../apps/demo-dapp/client.ts#L27). **Suggested command** `/impeccable clarify`.

### P1 · The extension layout can block taps when constrained to 320 px

The popup content is 376 px wide at a 320 px viewport. In Chromium touch emulation, content intercepted five bottom-navigation taps and both signing-step taps. Programmatic activation let the audit continue. The browser wallet uses a fluid body class. At 320 px, its navigation, review and final confirmation taps worked. Confirm the fix at extension size, under zoom, and in the browser layout after making the popup body fluid and checking dock and dialog hit targets.

**Location** [Popup body sizing](../apps/extension/popup/wallet.css#L24), [dock](../apps/extension/popup/wallet.css#L467), [review dialog](../apps/extension/popup/wallet.css#L616). **Suggested command** `/impeccable adapt`. [WCAG 2.2 Reflow](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html)

### P1 · Landing-page carousel and moving content lack a persistent pause control

The security carousel advances every 3.8 seconds, indefinitely. Hover and focus pause it, and reduced-motion mode disables autoplay. Touch users in the default motion mode have no persistent pause setting while reading. Add a labeled pause and resume control or start the carousel in manual mode. Apply the same control to other continuously moving content that readers need to follow.

**Location** [Repeating landing effects and carousel](../apps/dashboard/landing.js#L290). **Suggested command** `/impeccable animate`. [WCAG 2.2 Pause, Stop, Hide](https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html)

### P2 · Several controls are cramped on small screens

The keypad rows measure about 38 px high and the home account button about 30 px. The judge and verifier have compact navigation and disclosure rows of about 17–20 px. These are a usability concern. Measurements alone do not establish a WCAG failure because spacing and inline-control exceptions may apply. Increase the tap area of important controls, and check spacing separately around small disclosure rows.

**Location** [Wallet keypad](../apps/extension/popup/wallet.css#L793), [evidence detail styles](../apps/dashboard/dashboard.css#L233). **Suggested command** `/impeccable adapt`. [WCAG 2.2 Target Size (Minimum)](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html)

### P2 · The wallet starts a large bundle before every first interaction

The built worker is 3,194,455 bytes, or 683,277 bytes with local gzip. The route currently serves it with `Cache-Control: no-store` and no application-level compression. Hosting may apply its own compression. Profile load and unlock under network throttling, then separate signing code from the initial status path if the profile supports it. Keep cache-busting and the existing wallet CSP explicit.

**Location** [Web wallet build](../scripts/build-web-wallet.mjs), [response headers](../apps/dashboard/web-wallet.ts#L25), [worker transport](../apps/extension/popup/transport.ts). **Suggested command** `/impeccable optimize`.

### P2 · The dashboard and demo use inconsistent visual tokens

The main wallet uses charcoal and mint. The QoreX payment screen uses a white and blue system, and the demo stylesheet uses literal colors without shared color variables. The distinction between products can be intentional. Shared roles for testnet badges, errors, focus and link styling would reduce visual drift without merging the layouts.

**Location** [Wallet theme](../apps/extension/popup/wallet.css#L4), [payment theme](../apps/dashboard/consumer.css#L1), [demo styles](../apps/demo-dapp/demo.css). **Suggested command** `/impeccable extract`.

## What works

- Wallet actions use native form controls, dialogs, and live status regions. Signing review separates review from confirmation and shows fee and network.
- The web wallet fit the 320 px viewport in the inspected home, receive, review and signing states.
- The landing page supports reduced motion and keyboard-operated tabs. The network and verifier provide an explicit unavailable state when data cannot be fetched.

## Recommended actions

1. **P1** `/impeccable adapt` [wallet layout] for the constrained popup and its tap targets.
2. **P1** `/impeccable clarify` [landing CTAs] for the hosted and local demo paths.
3. **P1** `/impeccable animate` [landing carousel] for persistent motion control.
4. **P2** `/impeccable optimize` [web wallet worker] and `/impeccable extract` [shared states] for startup and UI consistency.
5. `/impeccable polish` after the fixes, then repeat the audit.
