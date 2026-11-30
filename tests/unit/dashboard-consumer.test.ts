import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import ts from "typescript";
import { describe, expect, it, vi } from "vitest";

const source = readFileSync(new URL("../../apps/dashboard/consumer.ts", import.meta.url), "utf8");
const script = ts
  .transpileModule(source, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.None },
  })
  .outputText.replace(/^export \{\};\s*$/m, "");

function browser(
  fetch = vi.fn(),
  provider?: { request: (args: { method: string }) => Promise<unknown> },
) {
  const handlers = new Map<string, (event: unknown) => void>();
  const app = {
    innerHTML: "",
    addEventListener(name: string, handler: (event: unknown) => void) {
      handlers.set(name, handler);
    },
  };
  class Click {
    constructor(readonly action: string) {}
    closest() {
      return { dataset: { action: this.action } };
    }
  }
  class Form {
    id = "receipt-form";
    constructor(readonly hash: string) {}
  }
  runInNewContext(script, {
    exports: {},
    document: { querySelector: () => app },
    Element: Click,
    HTMLFormElement: Form,
    FormData: class {
      constructor(readonly form: Form) {}
      get() {
        return this.form.hash;
      }
    },
    window: { qorex: { evm: provider } },
    fetch,
  });
  return {
    click(action: string) {
      handlers.get("click")!({ target: new Click(action) });
    },
    verify(hash: string) {
      handlers.get("submit")!({ target: new Form(hash), preventDefault() {} });
    },
    get html() {
      return app.innerHTML;
    },
  };
}

describe("live consumer payments", () => {
  const address = "0x0000000000000000000000000000000000004f92";
  const hash = "0x" + "ab".repeat(32);
  it("requires QoreX and does not expose simulated payment actions", () => {
    const app = browser();
    expect(app.html).toContain("Connect QoreX");
    expect(app.html).not.toContain("Pay with QoreX");
    expect(app.html).not.toContain("Demo mode");
  });

  it("does not query a balance or allow payment on the wrong chain", async () => {
    const request = vi.fn(async ({ method }: { method: string }) =>
      method === "eth_requestAccounts" ? [address] : "0x1",
    );
    const app = browser(vi.fn(), { request });
    app.click("connect");
    await vi.waitFor(() => expect(app.html).toContain("Switch to Diana"));
    expect(app.html).not.toContain("Open a sealed bill");
    expect(request.mock.calls.map(([{ method }]) => method)).toEqual([
      "eth_requestAccounts",
      "eth_chainId",
    ]);
  });

  it("lets a Diana wallet open a sealed bill without signing on connection", async () => {
    const request = vi.fn(async ({ method }: { method: string }) =>
      method === "eth_requestAccounts" ? [address] : method === "eth_chainId" ? "0x2648" : "0x0",
    );
    const app = browser(vi.fn(), { request });
    app.click("connect");
    await vi.waitFor(() => expect(app.html).toContain("Open a sealed bill"));
    expect(request.mock.calls.map(([{ method }]) => method)).toEqual([
      "eth_requestAccounts",
      "eth_chainId",
      "eth_getBalance",
    ]);
  });

  it("keeps an unavailable receipt unverified", async () => {
    const fetch = vi.fn(async () => ({
      ok: true,
      json: async () => ({ status: "INCOMPLETE_EVIDENCE" }),
    }));
    const app = browser(fetch);
    app.click("activity");
    app.verify(hash);
    await vi.waitFor(() => expect(app.html).toContain("Incomplete evidence"));
    expect(app.html).not.toContain("Verified payment");
    expect(fetch).toHaveBeenCalledWith("/api/receipt/" + hash, { cache: "no-store" });
  });
});
