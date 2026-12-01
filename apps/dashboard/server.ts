import { createServer } from "node:http";
import { handleDashboard } from "./handler.js";

const port = process.env.PORT === undefined ? 4173 : Number(process.env.PORT);
if (!Number.isInteger(port) || port < 0 || port > 65535) throw new Error("Invalid dashboard port.");
const walletOnly = process.env.QOREBOUND_WALLET_ONLY === "1";
const server = createServer(handleDashboard);
server.listen(port, (walletOnly && process.env.HOST) || "127.0.0.1", () => {
  const listener = server.address();
  if (listener && typeof listener !== "string")
    console.log("Bound payments: http://127.0.0.1:" + listener.port);
});
