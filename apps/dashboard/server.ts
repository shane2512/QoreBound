import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { judgePage, verifyDemoReceipt } from "./judge.js";
import { networkPage } from "./network.js";
import { createRequestStore } from "./request-store.js";
import { MAX_REQUEST_BODY_BYTES, REQUESTS_PATH } from "./request-wire.js";

const requestStore = createRequestStore();
const styles = await readFile(new URL("./dashboard.css", import.meta.url));

createServer(async (request, response) => {
  const path = request.url ?? "";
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
  if (request.method === "GET" && path === "/dashboard.css") {
    response.writeHead(200, { "Content-Type": "text/css; charset=utf-8" }).end(styles);
    return;
  }
  if (request.method !== "GET" || !["/", "/verify", "/network"].includes(path)) {
    response.writeHead(404).end();
    return;
  }

  const { status, html } =
    path === "/network"
      ? await networkPage()
      : {
          status: 200,
          html: judgePage(path === "/verify" ? await verifyDemoReceipt() : undefined),
        };
  response
    .writeHead(status, {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
    })
    .end(html);
}).listen(4173, "127.0.0.1", () => {
  console.log("Bound judge dashboard: http://127.0.0.1:4173");
});
