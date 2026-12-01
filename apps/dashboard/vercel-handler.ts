import type { IncomingMessage, ServerResponse } from "node:http";
import { handleDashboard } from "./handler.js";

export default async function dashboardOnVercel(
  request: IncomingMessage,
  response: ServerResponse,
) {
  const url = new URL(request.url ?? "/", "http://localhost");
  let path = url.pathname;
  if (url.pathname === "/app") {
    // The Build Output route passes the original path when invoking this function.
    const route = url.searchParams.get("__qorebound_path");
    if (!route?.startsWith("/") || route.startsWith("//")) {
      response.writeHead(404).end();
      return;
    }
    path = route;
  }
  url.searchParams.delete("__qorebound_path");
  request.url = path + url.search;
  await handleDashboard(request, response);
}
