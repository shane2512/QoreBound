import { createServer, type IncomingMessage } from "node:http";
import { readFile } from "node:fs/promises";
import ts from "typescript";
import { consumerPage } from "./consumer-page.js";
import { judgePage, verifyRecordedReceipt } from "./judge.js";
import { networkPage } from "./network.js";
import { getWalletAction, paymentReceipt, walletTransactionStatus } from "./live-payment.js";
import { createRequestStore } from "./request-store.js";
import { MAX_REQUEST_BODY_BYTES, REQUESTS_PATH } from "./request-wire.js";

const requestStore = createRequestStore();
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

const port = process.env.PORT === undefined ? 4173 : Number(process.env.PORT);
if (!Number.isInteger(port) || port < 0 || port > 65535) throw new Error("Invalid dashboard port.");

const server = createServer(async (request, response) => {
  const path = request.url ?? "";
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
  if (request.method !== "GET" || !["/", "/judge", "/verify", "/network"].includes(path)) {
    response.writeHead(404).end();
    return;
  }

  const { status, html } =
    path === "/network"
      ? await networkPage()
      : {
          status: 200,
          html:
            path === "/"
              ? consumerPage()
              : judgePage(path === "/verify" ? await verifyRecordedReceipt() : undefined),
        };
  response
    .writeHead(status, {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
    })
    .end(html);
});
server.listen(port, "127.0.0.1", () => {
  const listener = server.address();
  if (listener && typeof listener !== "string")
    console.log("Bound payments: http://127.0.0.1:" + listener.port);
});
