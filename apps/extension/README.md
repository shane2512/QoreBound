# QoreBound Manifest V3 foundation

From the repository root:

```powershell
pnpm install --frozen-lockfile
npm run extension:build
```

In Chrome or Edge, open the extensions page, turn on Developer mode, and
load the unpacked `dist/extension` folder. Open QoreBound. The popup checks
local vault status through its background worker. A new installation shows
**No vault has been created**.

`pnpm verify` builds the extension and runs vault, message-boundary, and
existing project checks. The vault tests use real Web Crypto with synthetic
test bytes. This foundation does not expose account setup, seed input, RPC,
or signing. Those entry points belong to the independent-wallet phase.

The manifest requests only storage. Content and in-page provider entrypoints
will be added after the transaction decoder and firewall pass their gates.
The legacy dashboard remains available for recorded payment evidence.
