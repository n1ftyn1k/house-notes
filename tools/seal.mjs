// Seals the envelope: node tools/seal.mjs "<words>" < items.json > js/envelope-data.js
// items.json is a list of {"label", "value"}. Keep it out of the repository.
import { keyFrom } from "../js/envelope.js";

const chunks = [];
for await (const chunk of process.stdin) chunks.push(chunk);
const items = JSON.parse(Buffer.concat(chunks).toString("utf8"));
const salt = crypto.getRandomValues(new Uint8Array(16));
const iv = crypto.getRandomValues(new Uint8Array(12));
const key = await keyFrom(process.argv[2], salt, "encrypt");
const data = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(JSON.stringify(items)));
const base64 = (value) => Buffer.from(value).toString("base64");
console.log(`// Written by tools/seal.mjs. Made-up details, encrypted with the words the owner gives the sitter.
export const SEALED = ${JSON.stringify({ salt: base64(salt), iv: base64(iv), data: base64(data) }, null, 2)};`);
