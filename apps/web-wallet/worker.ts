/// <reference lib="dom" />
import {
  accountStorageKey,
  readWalletCatalog,
  vaultKey,
} from "../extension/background/account-catalog.js";
import {
  isVaultRequest,
  type VaultReply,
  type VaultRequest,
} from "../../packages/shared-types/src/vault-messages.js";
import { EncryptedVault } from "../../packages/vault/src/index.js";
import { createBrowserStorage } from "./storage.js";

const scope = globalThis as unknown as {
  location: Location;
  navigator: Navigator;
  addEventListener(type: "message", listener: (event: MessageEvent<unknown>) => void): void;
};

// Hold one vault session per origin so two tabs cannot overwrite or sign from the same wallet.
const ready = new Promise<boolean>((resolve, reject) => {
  void scope.navigator.locks
    .request("qorebound-wallet-v1", { ifAvailable: true }, async (lock) => {
      resolve(Boolean(lock));
      if (lock) await new Promise<void>(() => {});
    })
    .catch(reject);
});

const storageReady = ready.then((locked) => (locked ? createBrowserStorage() : undefined));

async function startEngine(storage: ReturnType<typeof createBrowserStorage>) {
  const [{ createWalletManager }, { walletFailure }, { decodeManualSend }] = await Promise.all([
    import("../extension/background/accounts.js"),
    import("../extension/background/wallet.js"),
    import("../../packages/transaction-decoder/src/index.js"),
  ]);
  const unavailable = async () => {
    throw new Error("Extension-only action.");
  };
  const session = createWalletManager({
    storage,
    openSite: unavailable,
    openPayment: unavailable,
    webOrigin: scope.location.origin,
    nativeRest: scope.location.origin + "/wallet-diana",
  });
  return { session, walletFailure, decodeManualSend };
}

let engine: ReturnType<typeof startEngine> | undefined;
const runningEngine = () => engine;

async function startupReply(
  value: VaultRequest,
  storage: ReturnType<typeof createBrowserStorage>,
): Promise<VaultReply> {
  const accounts = await readWalletCatalog(storage);
  if (engine) return (await engine).session.route(value);
  if ("accountId" in value && value.accountId !== accounts.active)
    return { ok: false, reason: "The selected account changed. Refresh the wallet and try again." };
  const key = accountStorageKey(accounts.active, vaultKey);
  const status = new EncryptedVault({
    async read() {
      return (await storage.get(key))[key];
    },
    async write() {
      throw new Error("Status is read-only.");
    },
  });
  const state = await status.status();
  const started = runningEngine();
  if (started) return (await started).session.route(value);
  return { ok: true, state, ...(value.type === "accounts.list" ? { accounts } : {}) };
}

async function dispatch(value: unknown): Promise<VaultReply> {
  const storage = await storageReady;
  if (!storage) return { ok: false, reason: "Close the other QoreBound wallet tab, then reload." };
  if (
    !engine &&
    isVaultRequest(value) &&
    (value.type === "accounts.list" || value.type === "vault.status")
  )
    return startupReply(value, storage);
  if (
    value &&
    typeof value === "object" &&
    "type" in value &&
    value.type === "web.propose" &&
    Object.keys(value).length === 3 &&
    "id" in value &&
    typeof value.id === "string" &&
    "amountUqor" in value &&
    typeof value.amountUqor === "string" &&
    /^[1-9]\d{0,18}$/.test(value.amountUqor)
  ) {
    const { session, decodeManualSend } = await (engine ??= startEngine(storage));
    const { id, amountUqor } = value;
    return session.withWallet(async ({ route, agentAccess }) => {
      const status = await route({ type: "agent.status" });
      if (!status.ok || !status.agent || status.agent.id !== id)
        return { ok: false, reason: "Create a payment permission before sending a proposal." };
      const { owner, recipient, origin } = status.agent;
      const transaction = decodeManualSend({ kind: "send", recipient, amountUqor }, owner);
      await agentAccess.propose(id, origin, {
        chainId: transaction.chainId,
        messages: [transaction.message],
        fee: transaction.fee,
      });
      return route({ type: "agent.status" });
    });
  }
  if (
    !isVaultRequest(value) ||
    value.type.startsWith("site.") ||
    value.type.startsWith("kernel.") ||
    value.type === "agent.open"
  )
    return { ok: false, reason: "This action is unavailable in the web wallet." };
  return (await (engine ??= startEngine(storage))).session.route(value);
}

scope.addEventListener("message", (event) => {
  const port = event.ports[0];
  if (!port) return;
  void dispatch(event.data)
    .catch(async (error: unknown): Promise<VaultReply> => {
      const loading = engine;
      if (loading) {
        const started = await loading.catch(() => undefined);
        if (started) return started.walletFailure(error);
        if (engine === loading) engine = undefined;
      }
      return { ok: false, reason: "The web wallet could not load. Reload and try again." };
    })
    .then((reply) => port.postMessage(reply))
    .finally(() => port.close());
});
