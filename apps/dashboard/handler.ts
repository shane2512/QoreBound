import type { IncomingMessage, ServerResponse } from "node:http";
import { readFile } from "node:fs/promises";
import ts from "typescript";
import { consumerPage } from "./consumer-page.js";
import { judgePage, verifyRecordedReceipt } from "./judge.js";
import { networkPage } from "./network.js";
import { getWalletAction, paymentReceipt, walletTransactionStatus } from "./live-payment.js";
import { createRequestStore } from "./request-store.js";
import { MAX_REQUEST_BODY_BYTES, REQUESTS_PATH } from "./request-wire.js";
import { serveWebWallet } from "./web-wallet.js";

const requestStore = createRequestStore();
const publicFiles = new Map<string, readonly [string, string]>([
  ["/demo-dapp.css", ["../demo-dapp/demo.css", "text/css"]],
  ["/", ["./landing.html", "text/html"]],
  ["/landing.css", ["./landing.css", "text/css"]],
  ["/vendor/gsap.min.js", ["./vendor/gsap.min.js", "text/javascript"]],
  ["/landing.js", ["./landing.js", "text/javascript"]],
  ["/docs", ["./docs.html", "text/html"]],
  ["/docs/", ["./docs.html", "text/html"]],
  ["/docs.css", ["./docs.css", "text/css"]],
  ["/tokens.css", ["../extension/popup/tokens.css", "text/css"]],
  ["/wallet-guide", ["../extension/README.md", "text/plain"]],
  ["/security", ["../../SECURITY.md", "text/plain"]],
]);
const [styles, consumerStyles, consumerSource] = await Promise.all([
  readFile(new URL("./dashboard.css", import.meta.url)),
  readFile(new URL("./consumer.css", import.meta.url)),
  readFile(new URL("./consumer.ts", import.meta.url), "utf8"),
]);
const consumerScript = ts.transpileModule(consumerSource, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
}).outputText;

async function readPaymentBody(request: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    const bytes = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += bytes.length;
    if (size > MAX_REQUEST_BODY_BYTES) throw new Error("The payment file is too large.");
    chunks.push(bytes);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

const walletOnly = process.env.QOREBOUND_WALLET_ONLY === "1";
const walletUrl = process.env.QOREBOUND_WEB_WALLET_URL;
if (walletUrl) {
  const url = new URL(walletUrl);
  if (walletOnly || url.protocol !== "https:" || url.username || url.password)
    throw new Error("Configure an HTTPS wallet URL on the landing server only.");
}

export async function handleDashboard(request: IncomingMessage, response: ServerResponse) {
  if (await serveWebWallet(request, response, walletOnly, walletUrl)) return;
  const path = request.url ?? "";
  const [pathname = ""] = path.split("?");
  const file = publicFiles.get(pathname);
  if (request.method === "GET" && file) {
    try {
      const body = await readFile(new URL(file[0], import.meta.url));
      response
        .writeHead(200, {
          "Content-Type": file[1] + "; charset=utf-8",
          "Content-Security-Policy":
            "default-src 'none'; style-src 'self'; script-src 'self'; base-uri 'none'; frame-ancestors 'none'",
          "X-Content-Type-Options": "nosniff",
        })
        .end(body);
    } catch {
      response.writeHead(500).end("Could not load this resource.");
    }
    return;
  }
  if (request.method === "GET" && (path === "/demo-dapp" || path === "/demo-dapp.js")) {
    const page = path === "/demo-dapp";
    let body: string;
    try {
      const source = await readFile(
        new URL(page ? "../demo-dapp/index.html" : "../demo-dapp/client.ts", import.meta.url),
        "utf8",
      );
      body = page
        ? source
        : ts.transpileModule(source, {
            compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
          }).outputText;
    } catch {
      response
        .writeHead(500, { "Cache-Control": "no-store" })
        .end("The local demo could not load.");
      return;
    }
    response
      .writeHead(200, {
        "Content-Type": page ? "text/html; charset=utf-8" : "text/javascript; charset=utf-8",
        "Content-Security-Policy":
          "default-src 'none'; script-src 'self'; style-src 'self'; frame-ancestors 'none'; form-action 'none'; base-uri 'none'",
        "Cache-Control": "no-store",
      })
      .end(body);
    return;
  }
  const transactionMatch = /^\/api\/(receipt|transaction)\/(0x[0-9a-fA-F]{64})$/.exec(path);
  if (
    (request.method === "POST" && path === "/api/payment") ||
    (request.method === "GET" && transactionMatch)
  ) {
    const headers = {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      Connection: "close",
    };
    try {
      const result = transactionMatch
        ? await (transactionMatch[1] === "receipt"
            ? paymentReceipt(transactionMatch[2])
            : walletTransactionStatus(transactionMatch[2]))
        : await getWalletAction(await readPaymentBody(request));
      response.writeHead(200, headers).end(JSON.stringify(result));
    } catch (error) {
      const message =
        error instanceof Error && error.constructor === Error
          ? error.message
          : "Unable to read Diana or validate the payment file. Retry after checking the connection.";
      response.writeHead(400, headers).end(JSON.stringify({ error: message }));
    }
    return;
  }
  if (path === REQUESTS_PATH || path.startsWith(`${REQUESTS_PATH}/`)) {
    const chunks: Buffer[] = [];
    let size = 0;
    try {
      if (request.method === "POST") {
        for await (const chunk of request.iterator({ destroyOnReturn: false })) {
          const bytes = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
          size += bytes.length;
          if (size > MAX_REQUEST_BODY_BYTES) {
            response.writeHead(413, { Connection: "close" }).end();
            return;
          }
          chunks.push(bytes);
        }
      }
      const result = requestStore(
        request.method ?? "",
        path,
        Buffer.concat(chunks).toString("utf8"),
      );
      const body = await result.text();
      response
        .writeHead(result.status, {
          "Content-Type": "application/json; charset=utf-8",
          "Cache-Control": "no-store",
        })
        .end(body);
    } catch {
      response.writeHead(400).end();
    }
    return;
  }
  if (request.method === "GET" && (path === "/dashboard.css" || path === "/consumer.css")) {
    response
      .writeHead(200, { "Content-Type": "text/css; charset=utf-8" })
      .end(path === "/consumer.css" ? consumerStyles : styles);
    return;
  }
  if (request.method === "GET" && path === "/consumer.js") {
    response
      .writeHead(200, { "Content-Type": "text/javascript; charset=utf-8" })
      .end(consumerScript);
    return;
  }
  if (request.method !== "GET" || !["/payments", "/judge", "/verify", "/network"].includes(path)) {
    response.writeHead(404).end();
    return;
  }

  const { status, html } =
    path === "/network"
      ? await networkPage()
      : {
          status: 200,
          html:
            path === "/payments"
              ? consumerPage()
              : judgePage(path === "/verify" ? await verifyRecordedReceipt() : undefined),
        };
  response
    .writeHead(status, {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
    })
    .end(html);
}
