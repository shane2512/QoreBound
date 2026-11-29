import { parseSealedRequest, REQUESTS_PATH, type SealedRequest } from "./request-wire.js";

const MAX_STORED_REQUESTS = 128;

export function createRequestStore() {
  const stored = new Map<string, SealedRequest>();

  return (method: string, path: string, body?: string): Response => {
    if (method === "POST" && path === REQUESTS_PATH) {
      try {
        const value: unknown = JSON.parse(body ?? "");
        const sealed = parseSealedRequest(value);
        if (!sealed) return new Response(null, { status: 400 });
        if (stored.has(sealed.commitment)) return new Response(null, { status: 204 });
        if (stored.size >= MAX_STORED_REQUESTS) return new Response(null, { status: 503 });
        stored.set(sealed.commitment, sealed);
        return new Response(null, { status: 201 });
      } catch {
        return new Response(null, { status: 400 });
      }
    }
    if (method === "GET" && path.startsWith(`${REQUESTS_PATH}/`)) {
      const sealed = stored.get(path.slice(REQUESTS_PATH.length + 1));
      if (sealed) return Response.json(sealed);
    }
    return new Response(null, { status: 404 });
  };
}
