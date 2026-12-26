import { mkdirSync, readFileSync, writeFileSync, readdirSync } from "node:fs";
import { extname } from "node:path";
const types = {
  ".webp": "image/webp",
  ".woff2": "font/woff2",
  ".svg": "image/svg+xml",
  ".css": "text/css",
  ".html": "text/html; charset=utf-8",
  ".mjs": "text/javascript",
  ".txt": "text/plain",
};
const assets = {};
for (const f of readdirSync("dist", { withFileTypes: true })) {
  if (!f.isFile()) continue;
  const type = types[extname(f.name)];
  if (!type) throw Error("Unrecognized asset " + f.name);
  assets["/" + f.name] = [type, readFileSync("dist/" + f.name, "base64")];
}
mkdirSync("dist/server", { recursive: true });
writeFileSync(
  "dist/server/index.js",
  "const assets=" +
    JSON.stringify(assets) +
    ";\n" +
    readFileSync("site-worker.mjs", "utf8"),
);
