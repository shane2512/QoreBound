import { describe, expect, it } from "vitest";
import { EncryptedVault, type EncryptedRecord, type VaultStorage } from "../src/index.js";

const password = "disposable test password";
const fixture = () => new TextEncoder().encode("synthetic test material");

function setup() {
  let record: EncryptedRecord | undefined;
  const storage: VaultStorage = {
    async read() {
      return record;
    },
    async write(newRecord) {
      record = newRecord;
    },
  };
  return { storage, read: () => record };
}

describe("encrypted local vault", () => {
  it("stores just an encrypted versioned record and starts locked after restart", async () => {
    const { storage, read } = setup();
    const vault = new EncryptedVault(storage);
    expect(await vault.status()).toBe("empty");
    const payload = fixture();
    await vault.initialize(password, payload);
    const saved = read()!;
    expect(Object.keys(saved).sort()).toEqual(["ciphertext", "iv", "salt", "version"]);
    expect(saved.ciphertext).not.toContain(Buffer.from(payload).toString("hex"));
    expect(JSON.stringify(saved)).not.toContain(password);
    expect(await vault.status()).toBe("locked");
    await vault.unlock(password);
    expect(await vault.status()).toBe("unlocked");
    expect(await new EncryptedVault(storage).status()).toBe("locked");
    vault.lock();
    expect(await vault.status()).toBe("locked");
  });

  it("rejects wrong passwords and a modified encrypted record", async () => {
    const { storage, read } = setup();
    const vault = new EncryptedVault(storage);
    await vault.initialize(password, fixture());
    await expect(vault.unlock("incorrect test password")).rejects.toThrow("authentication failed");
    const saved = read()!;
    const byte = saved.ciphertext.startsWith("00") ? "01" : "00";
    await storage.write({ ...saved, ciphertext: byte + saved.ciphertext.slice(2) });
    await expect(vault.unlock(password)).rejects.toThrow("authentication failed");
    expect(await vault.status()).toBe("locked");
  });

  it("re-locks at the deadline and serializes initialization", async () => {
    let now = 10_000;
    const { storage } = setup();
    const vault = new EncryptedVault(storage, () => now);
    const create = vault.initialize(password, fixture());
    await expect(vault.initialize(password, fixture())).rejects.toThrow("already running");
    await create;
    await expect(vault.initialize(password, fixture())).rejects.toThrow("already exists");
    await vault.unlock(password);
    now += 120_000;
    expect(await vault.status()).toBe("locked");
  });

  it("drops an in-flight unlock after an explicit lock", async () => {
    const { storage } = setup();
    const vault = new EncryptedVault(storage);
    await vault.initialize(password, fixture());
    const unlocking = vault.unlock(password);
    vault.lock();
    await expect(unlocking).rejects.toThrow("unlock was cancelled");
    expect(await vault.status()).toBe("locked");
  });
});
