import type {
  VaultReply,
  VaultRequest,
} from "../../../packages/shared-types/src/vault-messages.js";
import {
  accountStorageKey,
  catalogKey,
  first,
  readWalletCatalog,
  type Catalog,
} from "./account-catalog.js";
import { createWallet } from "./wallet.js";

type Wallet = ReturnType<typeof createWallet>;

export function createWalletManager(options: Parameters<typeof createWallet>[0]) {
  const { storage } = options;
  let wallet: { id: string; session: Wallet } | undefined;
  let operations = 0;
  let changing = false;

  function accountWallet(id: string, disk = storage) {
    if (id === first) return createWallet({ ...options, storage: disk });
    const scoped = (key: string) => accountStorageKey(id, key);
    return createWallet({
      ...options,
      storage: {
        async get(key) {
          const name = scoped(key);
          return { [key]: (await disk.get(name))[name] };
        },
        async set(items) {
          await disk.set(
            Object.fromEntries(Object.entries(items).map(([key, value]) => [scoped(key), value])),
          );
        },
        remove: (key) => disk.remove(scoped(key)),
      },
    });
  }

  function session(active: string) {
    if (wallet?.id !== active) wallet = { id: active, session: accountWallet(active) };
    return wallet.session;
  }

  async function withWallet<T>(operation: (session: Wallet, catalog: Catalog) => Promise<T>) {
    if (changing) throw new Error("Wait for the current wallet action to finish.");
    operations++;
    try {
      const accounts = await readWalletCatalog(storage);
      return await operation(session(accounts.active), accounts);
    } finally {
      operations--;
    }
  }

  async function route(request: VaultRequest): Promise<VaultReply> {
    switch (request.type) {
      case "accounts.list":
        return withWallet(async (current, accounts) => {
          const reply = await current.route({ type: "vault.status" });
          return reply.ok ? { ...reply, accounts } : reply;
        });
      case "accounts.reveal":
        return withWallet(async (current, accounts) => {
          if (request.id !== accounts.active)
            throw new Error("The selected account changed. Refresh the wallet and try again.");
          return { ok: true, state: "unlocked", secret: await current.reveal(request) };
        });
      case "accounts.add":
      case "accounts.switch":
      case "accounts.rename":
        break;
      default:
        return withWallet((current, accounts) => {
          if (request.accountId !== undefined && request.accountId !== accounts.active)
            throw new Error("The selected account changed. Refresh the wallet and try again.");
          return current.route(request);
        });
    }

    if (changing || operations) throw new Error("Wait for the current wallet action to finish.");
    changing = true;
    try {
      const accounts = await readWalletCatalog(storage);
      const current = session(accounts.active);
      if (request.type === "accounts.rename") {
        if (request.id !== accounts.active)
          throw new Error("The selected account changed. Refresh the wallet and try again.");
        const status = await current.route({ type: "vault.status" });
        if (!status.ok || status.state !== "unlocked") throw new Error("Vault locked.");
        const next = {
          ...accounts,
          entries: accounts.entries.map((entry) =>
            entry.id === request.id ? { ...entry, label: request.label.trim() } : entry,
          ),
        };
        await storage.set({ [catalogKey]: next });
        return { ...status, accounts: next };
      }
      if (request.type === "accounts.switch") {
        if (!accounts.entries.some(({ id }) => id === request.id))
          throw new Error("That account is unavailable.");
        if (accounts.active === request.id) {
          const status = await current.route({ type: "vault.status" });
          return status.ok ? { ...status, accounts } : status;
        }
        const next = { ...accounts, active: request.id };
        const target = accountWallet(request.id);
        const status = await target.route({ type: "vault.status" });
        if (!status.ok || status.state !== "locked")
          throw new Error("That account is unavailable.");
        await current.route({ type: "vault.lock" });
        await storage.set({ [catalogKey]: next });
        wallet = { id: request.id, session: target };
        return { ok: true, state: "locked", accounts: next };
      }
      const id = accounts.entries.length ? crypto.randomUUID() : first;
      const setupRecords: Record<string, unknown> = {};
      const target = accountWallet(id, {
        get: (key) => storage.get(key),
        remove: (key) => storage.remove(key),
        async set(items) {
          Object.assign(setupRecords, items);
        },
      });
      const reply = await target.route(
        request.phrase === undefined
          ? { type: "vault.create", password: request.password }
          : { type: "vault.import", password: request.password, phrase: request.phrase },
      );
      if (!reply.ok) return reply;
      const next = {
        active: id,
        entries: [...accounts.entries, { id, label: request.label.trim() }],
      };
      await current.route({ type: "vault.lock" });
      await storage.set({ ...setupRecords, [catalogKey]: next });
      wallet = { id, session: accountWallet(id) };
      return { ...reply, accounts: next };
    } finally {
      changing = false;
    }
  }

  return { route, withWallet };
}
