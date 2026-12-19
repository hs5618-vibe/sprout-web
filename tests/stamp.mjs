// Run `npm run stamp` after changing any file, so installed copies update.
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const path = (file) => fileURLToPath(new URL(`../${file}`, import.meta.url));
export const worker = () => readFileSync(path("sw.js"), "utf8");
export const files = () => [...worker().match(/FILES = \[([^\]]+)\]/)[1].matchAll(/"([^"]+)"/g)].map((m) => (m[1] === "./" ? "index.html" : m[1]));
export function expectedVersion() {
  const hash = createHash("sha256");
  for (const file of files()) hash.update(file).update(readFileSync(path(file)));
  return hash.digest("hex").slice(0, 10);
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  writeFileSync(path("sw.js"), worker().replace(/VERSION = "[^"]*"/, `VERSION = "${expectedVersion()}"`));
  console.log("Stamped", expectedVersion());
}
