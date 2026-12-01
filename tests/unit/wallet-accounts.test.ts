import { describe, expect, it } from "vitest";
import { createWalletManager } from "../../apps/extension/background/accounts.js";
import { isVaultRequest } from "../../packages/shared-types/src/vault-messages.js";

describe("wallet accounts", () => {
  it("preserves a legacy account and keeps backup material and activity scoped to each account", async () => {
    const saved: Record<string, unknown> = {};
    const options = {
      storage: {
        get: async (key: string) => ({ [key]: saved[key] }),
        set: async (items: Record<string, unknown>) => {
          Object.assign(saved, items);
        },
        remove: async (key: string) => {
          delete saved[key];
        },
      },
      openSite: async () => {},
      openPayment: async () => {},
    };
    const firstPassword = "first account password";
    const secondPassword = "second account password";
    const manager = createWalletManager(options);
    const created = await manager.route({ type: "vault.create", password: firstPassword });
    if (!created.ok || !created.phrase) throw new Error("Expected legacy account creation");
    const legacyRecord = saved["qorebound.vault.v1"];
    const legacyActivity = { hash: "A".repeat(64), kind: "send", status: "confirmed" };
    saved["qorebound.lastWalletTransaction"] = legacyActivity;
    await expect(manager.route({ type: "accounts.list" })).resolves.toMatchObject({
      accounts: { active: "default", entries: [{ id: "default", label: "Account 1" }] },
    });
    const second = await manager.route({
      type: "accounts.add",
      label: "Second account",
      password: secondPassword,
    });
    if (!second.ok || !second.accounts || !second.phrase)
      throw new Error("Expected second account");
    const id = second.accounts.active;
    expect(id).not.toBe("default");
    expect(saved["qorebound.vault.v1"]).toEqual(legacyRecord);
    await expect(manager.route({ type: "wallet.receipt" })).resolves.not.toHaveProperty("activity");
    await expect(
      manager.route({
        type: "accounts.reveal",
        id,
        kind: "phrase",
        password: secondPassword,
      }),
    ).rejects.toThrow(/locked/i);
    await manager.route({ type: "vault.unlock", password: secondPassword });
    await expect(
      manager.route({
        type: "accounts.reveal",
        id,
        kind: "phrase",
        password: firstPassword,
      }),
    ).rejects.toThrow("Vault authentication failed.");
    await expect(
      manager.route({
        type: "accounts.reveal",
        id,
        kind: "phrase",
        password: secondPassword,
      }),
    ).resolves.toMatchObject({ secret: { value: second.phrase } });
    await expect(
      manager.route({
        type: "accounts.reveal",
        id,
        kind: "private-key",
        password: secondPassword,
      }),
    ).resolves.toMatchObject({ secret: { value: expect.stringMatching(/^0x[0-9a-f]{64}$/i) } });
    await manager.route({ type: "accounts.rename", id, label: "Renamed account" });
    const reopened = createWalletManager(options);
    await expect(reopened.route({ type: "accounts.list" })).resolves.toMatchObject({
      state: "locked",
      accounts: { active: id, entries: expect.arrayContaining([{ id, label: "Renamed account" }]) },
    });
    await expect(reopened.route({ type: "accounts.switch", id: "default" })).resolves.toMatchObject(
      { state: "locked" },
    );
    await reopened.route({ type: "vault.unlock", password: firstPassword });
    await expect(reopened.route({ type: "wallet.receipt" })).resolves.toMatchObject({
      activity: legacyActivity,
    });
    await expect(
      reopened.route({
        type: "accounts.reveal",
        id: "default",
        kind: "phrase",
        password: firstPassword,
      }),
    ).resolves.toMatchObject({ secret: { value: created.phrase } });
    await reopened.route({ type: "vault.lock" });
    await manager.route({ type: "vault.lock" });
  }, 15_000);

  it("rejects invalid account identifiers, export types and extra fields", () => {
    expect(isVaultRequest({ type: "accounts.switch", id: "../../secret" })).toBe(false);
    expect(
      isVaultRequest({
        type: "accounts.reveal",
        id: "default",
        kind: "everything",
        password: "test password here",
      }),
    ).toBe(false);
    expect(isVaultRequest({ type: "accounts.list", extra: true })).toBe(false);
  });
});
