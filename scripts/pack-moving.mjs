import { createHash } from "node:crypto";
import { closeSync, openSync, readFileSync, writeFileSync, writeSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const to = process.argv[2];
if (!to) throw new Error("say where to put it");
const out = openSync(to, "w");
const files = {};
let bytes = 0;
for (const kind of ["n", "s"]) {
  files[kind] = [];
  for (let n = 1; n <= 1025; n++) {
    const data = readFileSync(join(root, "moving", kind, `${n}.webm`));
    if (data.readUInt32BE(0) !== 0x1a45dfa3) throw new Error(`${kind} ${n} is broken`);
    writeSync(out, data);
    files[kind].push([data.length, createHash("sha256").update(data).digest("hex").slice(0, 32)]);
    bytes += data.length;
  }
}
closeSync(out);
writeFileSync(join(root, "electron", "animations.json"), JSON.stringify({ from: "v1", bytes, files }));
console.log(`${(bytes / 1e6).toFixed(0)} MB`);
