# Bound dashboard

Run `pnpm dashboard:dev` from the repository root and open
[the local status page](http://127.0.0.1:4173). The server checks the Cosmos and
EVM chain IDs with the shared chain client on each page load. It displays the
Cosmos block height from Diana or reports that Diana could not be verified.
The page requires network access and uses public endpoints.

The browser-compatible client in `confidential-client.ts` seals requests
locally and sends only salted ciphertext and its commitment to
`POST /api/requests`. The loopback development server stores up to 128
encrypted requests in memory. Read one with `GET /api/requests/<commitment>`.
The authorized recipient opens it locally using the original binding and
recipient keys. Restarting the server clears the store.
