// Serves this site and the clinic's on two origins of this machine, as they are laid out when
// published, with the published addresses swapped for local ones:
//   node tools/serve-local.mjs <folder that holds house-notes/ and fennel-street-vets/>
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";

const root = path.resolve(process.argv[2] ?? "..");
const SWAPS = [["https://n1ftyn1k0rg.github.io", "http://localhost:8081"], ["https://n1ftyn1k.github.io", "http://127.0.0.1:8080"]];
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".woff2": "font/woff2" };

async function answer(request, response) {
  let file = path.join(root, path.normalize(decodeURIComponent(new URL(request.url, "http://x").pathname)));
  if (file.endsWith(path.sep)) file += "index.html";
  const type = TYPES[path.extname(file)];
  try {
    if (!type || !file.startsWith(root + path.sep)) throw new Error("not served");
    let body = await readFile(file);
    if (/json|javascript|html/.test(type)) body = SWAPS.reduce((text, [from, to]) => text.replaceAll(from, to), body.toString("utf8"));
    response.writeHead(200, { "Content-Type": `${type}; charset=utf-8`, "Access-Control-Allow-Origin": "*", "Cache-Control": "no-store" });
    response.end(body);
  } catch {
    response.writeHead(404).end("Not found");
  }
}

createServer(answer).listen(8080, "127.0.0.1", () => console.log("House Notes:        http://127.0.0.1:8080/house-notes/"));
createServer(answer).listen(8081, "127.0.0.1", () => console.log("Fennel Street Vets: http://localhost:8081/fennel-street-vets/"));
