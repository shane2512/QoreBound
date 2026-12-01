export interface EncryptedRecord {
  readonly version: 1;
  readonly salt: string;
  readonly iv: string;
  readonly ciphertext: string;
}

export interface VaultStorage {
  read(): Promise<unknown>;
  write(record: EncryptedRecord): Promise<void>;
}

const iterations = 600_000;
const maxPayload = 4096;
const idleMs = 120_000;
const aad = new TextEncoder().encode("QoreBound local vault v1");
const validHex = /^(?:[0-9a-f]{2})+$/;
const hex = (bytes: Uint8Array) =>
  Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
const unhex = (value: string) =>
  Uint8Array.from(value.match(/../g) ?? [], (byte) => Number.parseInt(byte, 16));

function validateRecord(value: unknown): EncryptedRecord {
  if (
    !value ||
    typeof value !== "object" ||
    !("version" in value) ||
    value.version !== 1 ||
    !("salt" in value) ||
    typeof value.salt !== "string" ||
    value.salt.length !== 32 ||
    !validHex.test(value.salt) ||
    !("iv" in value) ||
    typeof value.iv !== "string" ||
    value.iv.length !== 24 ||
    !validHex.test(value.iv) ||
    !("ciphertext" in value) ||
    typeof value.ciphertext !== "string" ||
    value.ciphertext.length < 34 ||
    value.ciphertext.length > (maxPayload + 16) * 2 ||
    !validHex.test(value.ciphertext)
  ) {
    throw new Error("Invalid vault record.");
  }
  return { version: 1, salt: value.salt, iv: value.iv, ciphertext: value.ciphertext };
}

function sameRecord(a: EncryptedRecord, b: EncryptedRecord) {
  return a.salt === b.salt && a.iv === b.iv && a.ciphertext === b.ciphertext;
}

async function derive(password: string, salt: Uint8Array<ArrayBuffer>) {
  if (password.length < 12 || password.length > 1024)
    throw new Error("Use a password between 12 and 1024 characters.");
  const encoded = new TextEncoder().encode(password);
  try {
    const material = await crypto.subtle.importKey("raw", encoded, "PBKDF2", false, ["deriveKey"]);
    return await crypto.subtle.deriveKey(
      { name: "PBKDF2", hash: "SHA-256", salt, iterations },
      material,
      { name: "AES-GCM", length: 256 },
      false,
      ["encrypt", "decrypt"],
    );
  } finally {
    encoded.fill(0);
  }
}

async function decrypt(record: EncryptedRecord, key: CryptoKey) {
  try {
    const bytes = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: unhex(record.iv), additionalData: aad },
      key,
      unhex(record.ciphertext),
    );
    return new Uint8Array(bytes);
  } catch {
    throw new Error("Vault authentication failed.");
  }
}

/** Instantiate only in the trusted background worker. Unlock state is never persisted. */
export class EncryptedVault {
  private session: { key: CryptoKey; record: EncryptedRecord; deadline: number } | undefined;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private epoch = 0;
  private initializing = false;

  constructor(
    private readonly storage: VaultStorage,
    private readonly now = Date.now,
  ) {}

  async status(): Promise<"empty" | "locked" | "unlocked"> {
    try {
      const saved = await this.storage.read();
      if (saved === undefined) {
        if (this.session) this.lock();
        return "empty";
      }
      const record = validateRecord(saved);
      if (!this.session) return "locked";
      if (this.session.deadline > this.now() && sameRecord(record, this.session.record))
        return "unlocked";
      this.lock();
      return "locked";
    } catch (error) {
      this.lock();
      throw error;
    }
  }

  async initialize(password: string, payload: Uint8Array) {
    if (this.initializing) throw new Error("Vault setup is already running.");
    if (payload.length === 0 || payload.length > maxPayload)
      throw new Error("Invalid vault payload size.");
    const bytes = Uint8Array.from(payload);
    this.initializing = true;
    try {
      if ((await this.storage.read()) !== undefined) throw new Error("A vault already exists.");
      const salt = crypto.getRandomValues(new Uint8Array(16));
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const key = await derive(password, salt);
      const encrypted = await crypto.subtle.encrypt(
        { name: "AES-GCM", iv, additionalData: aad },
        key,
        bytes,
      );
      await this.storage.write({
        version: 1,
        salt: hex(salt),
        iv: hex(iv),
        ciphertext: hex(new Uint8Array(encrypted)),
      });
    } finally {
      bytes.fill(0);
      this.initializing = false;
    }
  }

  async unlock(password: string) {
    this.lock();
    const started = this.epoch;
    const record = validateRecord(await this.storage.read());
    const key = await derive(password, unhex(record.salt));
    const plaintext = await decrypt(record, key);
    plaintext.fill(0);
    const saved = validateRecord(await this.storage.read());
    if (started !== this.epoch || !sameRecord(record, saved))
      throw new Error("Vault unlock was cancelled.");
    this.session = { key, record, deadline: this.now() + idleMs };
    this.timer = setTimeout(() => this.lock(), idleMs);
  }

  /** Require the wallet password again before disclosing any recovery material. */
  async withPassword<T>(
    password: string,
    operation: (bytes: Uint8Array) => Promise<T>,
  ): Promise<T> {
    return this.use(async (_bytes, assertActive) => {
      const record = this.session!.record;
      const key = await derive(password, unhex(record.salt));
      const plaintext = await decrypt(record, key);
      try {
        assertActive();
        const result = await operation(plaintext);
        assertActive();
        return result;
      } finally {
        plaintext.fill(0);
      }
    });
  }

  /** Trusted worker use only. The callback must recheck before committing an external side effect. */
  async use<T>(operation: (bytes: Uint8Array, assertActive: () => void) => Promise<T>): Promise<T> {
    const session = this.session;
    const epoch = this.epoch;
    const assertActive = () => {
      if (
        !session ||
        this.epoch !== epoch ||
        this.session !== session ||
        session.deadline <= this.now()
      )
        throw new Error("Vault locked. Unlock it to continue.");
    };
    assertActive();
    if ((await this.status()) !== "unlocked" || !session) throw new Error("Vault locked.");
    const bytes = await decrypt(session.record, session.key);
    try {
      assertActive();
      return await operation(bytes, assertActive);
    } finally {
      bytes.fill(0);
    }
  }

  lock() {
    this.epoch++;
    this.session = undefined;
    clearTimeout(this.timer);
    this.timer = undefined;
  }
}
