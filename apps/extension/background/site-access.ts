import type { Sender, SiteReply } from "../chrome.js";

export const demoOrigin = "http://127.0.0.1:4173";
const demoUrl = demoOrigin + "/demo-dapp";
const storageKey = "qorebound.demoDappConnection";
type State = "pending" | "approved" | "disconnected";
type Storage = {
  get(key: string): Promise<Record<string, unknown>>;
  set(records: Record<string, unknown>): Promise<void>;
  remove(key: string): Promise<void>;
};

export function isDemoSender(sender: Sender, extensionId: string) {
  return (
    sender.id === extensionId &&
    sender.origin === demoOrigin &&
    sender.url === demoUrl &&
    sender.frameId === 0 &&
    Number.isInteger(sender.tab?.id)
  );
}

export function isDemoAccountRequest(
  message: unknown,
  sender: Sender,
  extensionId: string,
): message is { type: "qorebound.connect" | "qorebound.connect.status" } {
  return Boolean(
    isDemoSender(sender, extensionId) &&
    message &&
    typeof message === "object" &&
    Object.keys(message).length === 1 &&
    "type" in message &&
    (message.type === "qorebound.connect" || message.type === "qorebound.connect.status"),
  );
}

export function createSiteAccess(
  storage: Storage,
  exposeAddress: () => Promise<string>,
  now = Date.now,
  openApproval?: () => Promise<unknown>,
) {
  let queue: Promise<unknown> = Promise.resolve();
  function serialize<T>(operation: () => Promise<T>) {
    const current = queue.then(operation);
    queue = current.catch(() => undefined);
    return current;
  }

  async function state(): Promise<State> {
    const value = (await storage.get(storageKey))[storageKey];
    if (value === "approved") return "approved";
    if (typeof value === "number" && Number.isSafeInteger(value) && value > now()) return "pending";
    return "disconnected";
  }

  return {
    status: () => serialize(state),
    approve: () =>
      serialize(async () => {
        if ((await state()) !== "pending")
          throw new Error("The site connection request has expired.");
        await storage.set({ [storageKey]: "approved" });
      }),
    revoke: () =>
      serialize(async () => {
        await storage.remove(storageKey);
      }),
    connect: (interactive = true) =>
      serialize(async (): Promise<SiteReply> => {
        const current = await state();
        if (current !== "approved") {
          if (current === "disconnected") {
            if (!interactive) return { ok: false, reason: "DECLINED_OR_EXPIRED" };
            await storage.set({ [storageKey]: now() + 120_000 });
            // Keep the request accessible from the toolbar if window creation fails.
            void openApproval?.().catch(() => undefined);
          }
          return { ok: false, reason: "APPROVAL_REQUIRED" };
        }
        const address = await exposeAddress().catch(() => undefined);
        if (!address) {
          if (interactive) void openApproval?.().catch(() => undefined);
          return { ok: false, reason: "WALLET_LOCKED" };
        }
        return { ok: true, address, chainId: "qorechain-diana" };
      }),
  };
}
