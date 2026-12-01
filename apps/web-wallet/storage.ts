export function createBrowserStorage() {
  const database = new Promise<IDBDatabase>((resolve, reject) => {
    const opening = indexedDB.open("qorebound-wallet-v1", 1);
    opening.onupgradeneeded = () => opening.result.createObjectStore("wallet");
    opening.onsuccess = () => resolve(opening.result);
    opening.onerror = () => reject(opening.error);
  });

  async function transact<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => () => T) {
    const db = await database;
    return new Promise<T>((resolve, reject) => {
      const transaction = db.transaction("wallet", mode);
      const result = run(transaction.objectStore("wallet"));
      transaction.oncomplete = () => resolve(result());
      transaction.onabort = () => reject(transaction.error ?? new Error("Wallet storage failed."));
    });
  }

  return {
    async get(key: string) {
      return {
        [key]: await transact("readonly", (store) => {
          const request = store.get(key);
          return () => request.result;
        }),
      };
    },
    async set(items: Record<string, unknown>) {
      await transact("readwrite", (store) => {
        for (const [key, value] of Object.entries(items)) store.put(value, key);
        return () => undefined;
      });
    },
    async remove(key: string) {
      await transact("readwrite", (store) => {
        store.delete(key);
        return () => undefined;
      });
    },
  };
}
