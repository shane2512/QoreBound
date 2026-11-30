# Bound dashboard

Run `pnpm dashboard:dev` from the repository root and open
[the judge dashboard](http://127.0.0.1:4173). The walkthrough needs no wallet,
environment file, or faucet funds.

1. In **Payment walkthrough**, expand the request, intent and policy fields.
   Open **Payment block** to inspect the confirmed Diana run.
2. Select **Verify live**. With Diana RPC access, you should see **Receipt
   verified live**, receipt **3** and block **11014708**. If RPC access fails,
   the recorded walkthrough remains available and the live result says
   **Live check unavailable**.
3. Open **Attack lab** and select any case to reveal its recorded rejection
   code. These controls replay the eight read-only Diana results locally.

The [network status page](http://127.0.0.1:4173/network) checks the Cosmos and
EVM chain IDs and displays the latest Cosmos block height when reachable.

The browser-compatible client in `confidential-client.ts` seals requests
locally and sends only salted ciphertext and its commitment to
`POST /api/requests`. The loopback development server stores up to 128
encrypted requests in memory. Read one with `GET /api/requests/<commitment>`.
The authorized recipient opens it locally using the original binding and
recipient keys. Restarting the server clears the store.
