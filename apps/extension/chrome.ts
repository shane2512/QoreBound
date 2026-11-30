import type { VaultReply, VaultRequest } from "../../packages/shared-types/src/vault-messages.js";

type Sender = { id?: string; url?: string };
type ChromeApi = {
  runtime: {
    id: string;
    getURL(path: string): string;
    sendMessage(request: VaultRequest): Promise<VaultReply | undefined>;
    onMessage: {
      addListener(
        listener: (
          value: unknown,
          sender: Sender,
          respond: (reply: VaultReply) => void,
        ) => boolean | undefined,
      ): void;
    };
  };
  storage: {
    local: {
      get(key: string): Promise<Record<string, unknown>>;
      set(items: Record<string, unknown>): Promise<void>;
      setAccessLevel(options: { accessLevel: "TRUSTED_CONTEXTS" }): Promise<void>;
    };
  };
};

export const chrome = (globalThis as typeof globalThis & { chrome: ChromeApi }).chrome;
