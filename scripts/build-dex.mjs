import { writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
let Dex;
for (const at of [join(root, "eff1gy", "package.json"), join(root, "..", "Eff1gy", "package.json")]) {
  try { Dex ??= createRequire(at)("@pkmn/dex").Dex; } catch {}
}
if (!Dex) throw new Error("run npm install in eff1gy first");

const MAX = 1025;
const all = [...Dex.data.Species ? Object.keys(Dex.data.Species) : []].map((id) => Dex.species.get(id)).filter((s) => s.num >= 1 && s.num <= MAX);
const base = new Map();
for (const s of all) if (!s.forme && !base.has(s.num)) base.set(s.num, s);
for (const s of all) if (!base.has(s.num)) base.set(s.num, Dex.species.get(s.baseSpecies));

const how = (s) => {
  const o = {};
  if (s.evoType) o.by = s.evoType;
  if (s.evoLevel) o.lv = s.evoLevel;
  if (s.evoItem) o.item = s.evoItem;
  if (s.evoMove) o.move = s.evoMove;
  if (s.evoCondition) o.if = s.evoCondition;
  if (s.evoRegion) o.region = s.evoRegion;
  return o;
};

const out = [null];
for (let n = 1; n <= MAX; n++) {
  const s = base.get(n);
  const row = { n: s.baseSpecies.replace(/-F$/, "♀").replace(/-M$/, "♂"), t: s.types };
  if (s.prevo) {
    const p = Dex.species.get(s.prevo);
    row.from = p.num;
    if (p.forme && /Alola|Galar|Hisui|Paldea/.test(p.forme)) row.was = p.forme.split("-")[0];
    row.how = how(s);
  }
  const tag = s.tags?.includes("Mythical") ? "m" : s.tags?.length && !s.tags.includes("Paradox") ? "l" : "";
  if (tag) row.k = tag;
  if (s.eggGroups?.[0] === "Undiscovered") row.noEgg = 1;
  out.push(row);
}
await writeFile(join(root, "src", "data", "dex.json"), JSON.stringify(out));
console.log(out.length - 1, JSON.stringify(out).length, out.filter((x) => x?.from).length);
for (const n of [26, 64, 94, 133, 136, 172, 196, 475, 589, 617, 462, 862, 865, 899, 900, 979, 980, 1000, 899, 350, 490, 808, 892]) console.log(n, JSON.stringify(out[n]));
