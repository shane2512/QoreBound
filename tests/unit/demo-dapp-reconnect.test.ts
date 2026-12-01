import { expect, it, vi } from "vitest";

it("retries a stale extension context after one reload, then surfaces a connection failure", async () => {
  vi.useFakeTimers();
  const origin = "http://127.0.0.1:4173";
  const href = origin + "/demo-dapp";
  const saved = new Map<string, string>();
  const status = { textContent: "" };
  const reload = vi.fn();
  const postMessage = vi.fn();
  const callbacks = new Map<string, (event: unknown) => void>();
  const window = {
    postMessage,
    addEventListener: (name: string, callback: (event: unknown) => void) =>
      callbacks.set(name, callback),
  };
  const form = {
    addEventListener: (name: string, callback: (event: unknown) => void) =>
      callbacks.set(name, callback),
  };
  const replyWithStaleContext = () => {
    const request = postMessage.mock.lastCall?.[0];
    callbacks.get("message")?.({
      source: window,
      origin,
      data: {
        type: "qorebound.connect.reply",
        id: request.id,
        reply: { ok: false, reason: "RELOAD" },
      },
    });
  };
  vi.stubGlobal("location", { href, reload });
  vi.stubGlobal("window", window);
  vi.stubGlobal("document", {
    querySelector: (selector: string) => {
      if (selector === "#connect") return form;
      if (selector === "#proposal") return { addEventListener: vi.fn() };
      return status;
    },
  });
  vi.stubGlobal("sessionStorage", {
    getItem: (key: string) => saved.get(key),
    setItem: (key: string, value: string) => saved.set(key, value),
    removeItem: (key: string) => saved.delete(key),
  });
  try {
    await import("../../apps/demo-dapp/client.js");
    callbacks.get("submit")?.({ preventDefault() {} });
    expect(postMessage).toHaveBeenCalledTimes(1);
    replyWithStaleContext();
    expect(reload).toHaveBeenCalledTimes(1);
    vi.resetModules();
    await import("../../apps/demo-dapp/client.js");
    expect(postMessage).toHaveBeenCalledTimes(2);
    replyWithStaleContext();
    expect(reload).toHaveBeenCalledTimes(1);
    expect(saved.size).toBe(0);
    expect(status.textContent).toContain("cannot reach QoreBound's background worker");
  } finally {
    vi.clearAllTimers();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.resetModules();
  }
});
