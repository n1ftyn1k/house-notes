// Opens the sealed envelope. Its contents are published only in encrypted form
// (envelope-data.js, written by tools/seal.mjs), so they are in no file, prompt or action.
import { SEALED } from "./envelope-data.js";

export const ITERATIONS = 600_000;

export const normalWords = (words) => words.trim().toLowerCase().replace(/\s+/g, " ");

export async function keyFrom(words, salt, usage) {
  const material = await crypto.subtle.importKey("raw", new TextEncoder().encode(normalWords(words)), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations: ITERATIONS },
    material, { name: "AES-GCM", length: 256 }, false, [usage],
  );
}

const bytes = (base64) => Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));

/** The envelope's items as [{label, value}], or null when the words are wrong. */
export async function openEnvelope(words) {
  const key = await keyFrom(words, bytes(SEALED.salt), "decrypt");
  try {
    const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: bytes(SEALED.iv) }, key, bytes(SEALED.data));
    return JSON.parse(new TextDecoder().decode(plain));
  } catch {
    return null;
  }
}
