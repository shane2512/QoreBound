import {
  walletAccountId,
  walletAccountLabel,
  type WalletAccount,
} from "../../../packages/shared-types/src/vault-messages.js";

export const catalogKey = "qorebound.accounts.v1";
export const vaultKey = "qorebound.vault.v1";
export const first = "default";
export type Catalog = { active: string; entries: WalletAccount[] };
type AccountStorage = { get(key: string): Promise<Record<string, unknown>> };

export function accountStorageKey(id: string, key: string) {
  return id === first ? key : `qorebound.account.${id}.${key}`;
}

export async function readWalletCatalog(storage: AccountStorage): Promise<Catalog> {
  const saved = (await storage.get(catalogKey))[catalogKey] as Catalog | undefined;
  if (saved === undefined) {
    const exists = (await storage.get(vaultKey))[vaultKey] !== undefined;
    return { active: first, entries: exists ? [{ id: first, label: "Account 1" }] : [] };
  }
  if (
    !saved ||
    !Array.isArray(saved.entries) ||
    !saved.entries.every(
      (entry) => entry && walletAccountId(entry.id) && walletAccountLabel(entry.label),
    ) ||
    new Set(saved.entries.map(({ id }) => id)).size !== saved.entries.length ||
    !saved.entries.some(({ id }) => id === saved.active)
  )
    throw new Error("Invalid wallet accounts.");
  return saved;
}
