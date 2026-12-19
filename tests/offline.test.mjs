import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { expectedVersion, files, worker } from "./stamp.mjs";

const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");

test("the offline copy is stamped with the current files (if this fails: npm run stamp)", () => {
  assert.ok(worker().includes(`VERSION = "${expectedVersion()}"`));
});
test("every file the app loads is in the offline copy", () => {
  const list = files();
  for (const file of list.filter((f) => f.endsWith(".js"))) {
    for (const [, name] of read(file).matchAll(/^import .*? from "\.\/([^"]+)"|^\} from "\.\/([^"]+)"/gms)) if (name) assert.ok(list.includes(name), name);
  }
  for (const [, name] of read("index.html").matchAll(/(?:src|href)="([^"]+)"/g)) assert.ok(list.includes(name), name);
});
test("nothing is loaded from other sites", () => {
  for (const file of files().filter((f) => !f.endsWith(".png"))) {
    assert.deepEqual(read(file).match(/https?:\/\/(?!www\.w3\.org)[^"'\s]+/g) ?? [], [], file);
  }
});
test("every script parses", () => {
  for (const file of [...files().filter((f) => f.endsWith(".js")), "sw.js", "demo.js"]) {
    const result = spawnSync(process.execPath, ["--check", fileURLToPath(new URL(`../${file}`, import.meta.url))], { encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr);
  }
});
