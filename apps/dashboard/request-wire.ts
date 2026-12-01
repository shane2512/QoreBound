import { MAX_CIPHERTEXT_BYTES } from "../../packages/crypto-adapter/src/request-wire.js";

export {
  COMMITMENT_SALT_BYTES,
  parseSealedRequest,
  type SealedRequest,
} from "../../packages/crypto-adapter/src/request-wire.js";

export const REQUESTS_PATH = "/api/requests";
export const MAX_REQUEST_BODY_BYTES = MAX_CIPHERTEXT_BYTES * 2 + 128;
