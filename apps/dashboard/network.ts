import { connectChain } from "../../packages/chain-client/src/index.js";

export async function networkPage(
  connect = connectChain,
): Promise<{ status: number; html: string }> {
  try {
    const chain = await connect();
    return {
      status: 200,
      html: page(`<p>Diana testnet verified</p>
      <dl>
        <dt>Cosmos chain ID</dt><dd>${chain.cosmosChainId}</dd>
        <dt>EVM chain ID</dt><dd>${chain.evmChainId}</dd>
        <dt>Latest block</dt><dd>${chain.latestHeight}</dd>
      </dl>`),
    };
  } catch {
    return {
      status: 503,
      html: page("<p>Diana testnet could not be verified. Check network access and refresh.</p>"),
    };
  }
}

function page(content: string): string {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Bound | Network status</title>
  <link rel="stylesheet" href="/tokens.css">
  <style>
    body { font: 1rem/1.5 system-ui, sans-serif; color: var(--qb-teal); background: var(--qb-paper); margin: 0; }
    main { max-width: 34rem; margin: 12vh auto; padding: 2rem; }
    h1 { line-height: 1.1; font-size: clamp(2.25rem, 6vw, 3.5rem); }
    dl { display: grid; grid-template-columns: 1fr auto; gap: .55rem 1.25rem; padding: 1rem 0; }
    dd { margin: 0; font-family: ui-monospace, monospace; }
    nav { display: flex; flex-wrap: wrap; gap: .25rem 1rem; }
    a { display: inline-flex; align-items: center; min-height: 44px; color: var(--qb-focus-light); text-underline-offset: .2em; }
    a:focus-visible { outline: 3px solid var(--qb-focus-light); outline-offset: 3px; }
  </style>
</head>
<body><main>
  <h1>Bound network status</h1>
  ${content}
  <nav aria-label="Network actions"><a href="/network">Refresh status</a><a href="/">QoreBound home</a></nav>
</main></body>
</html>`;
}
