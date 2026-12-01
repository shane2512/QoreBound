import type { IncomingMessage, ServerResponse } from "node:http";
import { readFile } from "node:fs/promises";
import { TESTNET_ENDPOINTS } from "../../packages/config/src/index.js";

const scripts = "text/javascript; charset=utf-8";
const css = "text/css; charset=utf-8";
const files = new Map<string, readonly [string, string]>([
  ["/wallet/", ["index.html", "text/html; charset=utf-8"]],
  ["/wallet/index.js", ["index.js", scripts]],
  ["/wallet/worker.js", ["worker.js", scripts]],
  ["/wallet/wallet.css", ["wallet.css", css]],
  ["/wallet/tokens.css", ["tokens.css", css]],
  ["/wallet/qr-license.txt", ["qr-license.txt", "text/plain; charset=utf-8"]],
]);

const reads = [
  /^\/cosmos\/base\/tendermint\/v1beta1\/node_info$/,
  /^\/cosmos\/(?:auth\/v1beta1\/accounts|bank\/v1beta1\/balances)\/qor1[0-9a-z]{38}$/,
  /^\/qorechain\/pqc\/v1\/(?:protocol_features|account\/qor1[0-9a-z]{38})$/,
  /^\/cosmos\/tx\/v1beta1\/txs\/[A-F0-9]{64}$/,
];
const relayPrefix = "/wallet-diana";
const walletChunk = /^\/wallet\/(chunks\/[A-Z0-9]{8}\.js)$/;
const broadcastPath = "/cosmos/tx/v1beta1/txs";
const headers = {
  "Cache-Control": "no-store",
  "Content-Security-Policy":
    "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; worker-src 'self'; connect-src 'self'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'",
  "Referrer-Policy": "no-referrer",
  "Cross-Origin-Resource-Policy": "same-origin",
  "X-Content-Type-Options": "nosniff",
};

async function signedBroadcast(request: IncomingMessage) {
  if (request.headers["content-type"] !== "application/json") return;
  const chunks: Buffer[] = [];
  let length = 0;
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    const bytes = Buffer.from(chunk);
    length += bytes.length;
    if (length > 32_768) return;
    chunks.push(bytes);
  }
  const body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  if (
    body &&
    Object.keys(body).length === 2 &&
    body.mode === "BROADCAST_MODE_SYNC" &&
    typeof body.tx_bytes === "string" &&
    /^[A-Za-z0-9+/]+={0,2}$/.test(body.tx_bytes)
  )
    return JSON.stringify({ mode: body.mode, tx_bytes: body.tx_bytes });
}

export async function serveWebWallet(
  request: IncomingMessage,
  response: ServerResponse,
  walletOnly: boolean,
  publicWalletUrl?: string,
) {
  const path = (request.url ?? "").split("?")[0]!;
  if (
    request.method === "GET" &&
    (path === "/wallet" || (walletOnly && path === "/") || (publicWalletUrl && path === "/wallet/"))
  ) {
    response.writeHead(302, { ...headers, Location: publicWalletUrl ?? "/wallet/" }).end();
    return true;
  }
  const chunk = walletChunk.exec(path)?.[1];
  const file = chunk ? ([chunk, scripts] as const) : files.get(path);
  if (request.method === "GET" && file) {
    try {
      const script = file[1] === scripts;
      const gzip =
        script &&
        request.headers["accept-encoding"]
          ?.split(",")
          .some((encoding) => /^gzip(?:\s*;\s*q=(?!0(?:\.0*)?$)[\d.]+)?$/i.test(encoding.trim()));
      const body = await readFile(
        new URL(`../../dist/web-wallet/${file[0]}${gzip ? ".gz" : ""}`, import.meta.url),
      );
      response
        .writeHead(200, {
          ...headers,
          ...(chunk ? { "Cache-Control": "public, max-age=31536000, immutable" } : {}),
          ...(script ? { Vary: "Accept-Encoding" } : {}),
          ...(gzip ? { "Content-Encoding": "gzip" } : {}),
          "Content-Type": file[1],
        })
        .end(body);
    } catch {
      response
        .writeHead(503, headers)
        .end("Web wallet bundle is unavailable. Run npm run wallet:build.");
    }
    return true;
  }
  if (path.startsWith(relayPrefix + "/")) {
    const endpoint = path.slice(relayPrefix.length);
    const send = request.method === "POST" && endpoint === broadcastPath;
    if (!send && !(request.method === "GET" && reads.some((pattern) => pattern.test(endpoint)))) {
      response.writeHead(404, headers).end();
      return true;
    }
    let body: string | undefined;
    if (send) {
      // JSON requires a successful preflight from other origins. This relay grants no CORS access.
      const site = request.headers["sec-fetch-site"];
      if (site !== undefined && site !== "same-origin") {
        response.writeHead(403, headers).end();
        return true;
      }
      body = await signedBroadcast(request).catch(() => undefined);
      if (!body) {
        response.writeHead(400, headers).end("Invalid signed transaction.");
        return true;
      }
    }
    try {
      const upstream = await fetch(TESTNET_ENDPOINTS.rest + endpoint, {
        ...(body ? { method: "POST", body, headers: { "Content-Type": "application/json" } } : {}),
        redirect: "error",
        signal: AbortSignal.timeout(12_000),
      });
      const result = await upstream.text();
      response
        .writeHead(upstream.status, { ...headers, "Content-Type": "application/json" })
        .end(result);
    } catch {
      response.writeHead(502, headers).end("Diana is unavailable.");
    }
    return true;
  }
  if (!walletOnly) return false;
  response.writeHead(404, headers).end();
  return true;
}
