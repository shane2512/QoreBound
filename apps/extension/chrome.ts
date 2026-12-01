import type { VaultReply, VaultRequest } from "../../packages/shared-types/src/vault-messages.js";

export type Sender = {
  id?: string;
  url?: string;
  origin?: string;
  frameId?: number;
  tab?: { id?: number };
};
export type SiteReply =
  | { ok: true; address: string; chainId: "qorechain-diana" }
  | { ok: true; proposal: "AWAITING_REVIEW"; windowOpened: boolean }
  | {
      ok: false;
      reason:
        | "APPROVAL_REQUIRED"
        | "DECLINED_OR_EXPIRED"
        | "WALLET_LOCKED"
        | "UNAVAILABLE"
        | "STORAGE_UNAVAILABLE"
        | "PROPOSAL_REJECTED";
    };
type ChromeApi = {
  runtime: {
    id: string;
    getURL(path: string): string;
    getManifest?(): { version: string };
    sendMessage(request: VaultRequest): Promise<VaultReply | undefined>;
    sendMessage(
      request:
        | { type: "qorebound.connect" | "qorebound.connect.status" }
        | { type: "qorebound.propose"; capabilityId: string; transaction: unknown },
    ): Promise<SiteReply | undefined>;
    onMessage: {
      addListener(
        listener: (
          value: unknown,
          sender: Sender,
          respond: (reply: VaultReply | SiteReply) => void,
        ) => boolean | undefined,
      ): void;
    };
  };
  windows: {
    create(options: {
      url: string;
      type: "popup";
      focused: boolean;
      width: number;
      height: number;
    }): Promise<unknown>;
  };
  storage: {
    local: {
      get(key: string): Promise<Record<string, unknown>>;
      set(items: Record<string, unknown>): Promise<void>;
      remove(key: string): Promise<void>;
      setAccessLevel(options: { accessLevel: "TRUSTED_CONTEXTS" }): Promise<void>;
    };
  };
};

export const chrome = (globalThis as typeof globalThis & { chrome: ChromeApi }).chrome;
