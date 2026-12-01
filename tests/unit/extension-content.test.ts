import { afterEach, describe, expect, it, vi } from "vitest";

const origin = "http://127.0.0.1:4173";
const id = "11111111-1111-1111-1111-111111111111";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe("demo content bridge", () => {
  it.each([
    ["synchronous", "Extension context invalidated.", "RELOAD"],
    ["asynchronous", "Extension context invalidated.", "RELOAD"],
    ["asynchronous", "Could not establish connection.", "NO_WALLET_REPLY"],
    ["empty", "", "NO_WALLET_REPLY"],
  ])("classifies a %s runtime result (%s) as %s", async (mode, message, reason) => {
    const sendMessage = vi.fn(() => {
      if (mode === "empty") return Promise.resolve(undefined);
      if (mode === "synchronous") throw new Error(message);
      return Promise.reject(new Error(message));
    });
    let listener: ((event: unknown) => Promise<void>) | undefined;
    const postMessage = vi.fn();
    const target = {
      get top() {
        return this;
      },
      postMessage,
      addEventListener(_type: string, callback: (event: unknown) => Promise<void>) {
        listener = callback;
      },
    };
    vi.stubGlobal("chrome", { runtime: { sendMessage } });
    vi.stubGlobal("window", target);
    vi.stubGlobal("location", { href: origin + "/demo-dapp" });
    await import("../../apps/extension/content/demo-site.js");
    expect(listener).toBeDefined();
    await listener?.({ source: target, origin, data: { type: "qorebound.connect.request", id } });
    expect(sendMessage).toHaveBeenCalledExactlyOnceWith({ type: "qorebound.connect" });
    expect(postMessage).toHaveBeenCalledExactlyOnceWith(
      {
        type: "qorebound.connect.reply",
        id,
        reply: { ok: false, reason },
      },
      origin,
    );
  });
});
