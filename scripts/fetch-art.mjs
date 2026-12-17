import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
let sharp;
for (const at of [join(root, "eff1gy", "package.json"), join(root, "..", "Eff1gy", "package.json")]) {
  try { sharp ??= createRequire(at)("sharp"); } catch {}
}
if (!sharp) throw new Error("run npm install in eff1gy first, sharp comes from there");

const BASE = "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/home";
const CSV = "https://raw.githubusercontent.com/PokeAPI/pokeapi/master/data/v2/csv";
const art = join(root, "public", "art");
const raw = join(root, "scripts", ".cache", "home");
const SIZES = [["", 512, 82], ["t", 168, 80]];

async function csv(name) {
  const file = join(root, "scripts", ".cache", `${name}.csv`);
  await mkdir(dirname(file), { recursive: true });
  if (!existsSync(file)) await writeFile(file, await (await fetch(`${CSV}/${name}.csv`)).text());
  const [head, ...rows] = (await readFile(file, "utf8")).trim().split(/\r?\n/).map((l) => l.split(","));
  return rows.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i]])));
}

const SKIP = /-(mega|gmax|totem|eternamax|primal|starter|cosplay|rock-star|belle|pop-star|phd|libre|ultra|stellar|terastal|zen|school|busted|complete|blade|pirouette|sunny|rainy|snowy|crowned|hangry|noice|gorging|gulping|hero|build|mode)\b|battle-bond|ash$/;
const jobs = Array.from({ length: 1025 }, (_, i) => ({ file: String(i + 1), out: String(i + 1) }));
for (const p of await csv("pokemon")) if (+p.id > 10000 && !SKIP.test(p.identifier)) jobs.push({ file: p.id, out: `f/${p.identifier}` });
for (const f of await csv("pokemon_forms")) if (+f.pokemon_id < 10000 && f.form_identifier && f.is_default === "0" && !SKIP.test(f.identifier)) jobs.push({ file: `${f.pokemon_id}-${f.form_identifier}`, out: `f/${f.identifier}` });

for (const d of ["", "f", "s", "s/f"]) for (const at of [join(art, d), join(art, "t", d), join(raw, d)]) await mkdir(at, { recursive: true });
const queue = jobs.flatMap((j) => [j, { file: `shiny/${j.file}`, out: `s/${j.out}` }]);
const total = queue.length;
const missing = [];
let done = 0;
await Promise.all(Array.from({ length: 20 }, async () => {
  for (let job; (job = queue.pop());) {
    try {
      const kept = join(raw, `${job.out}.png`);
      if (!existsSync(kept)) {
        const res = await fetch(`${BASE}/${job.file}.png`);
        if (!res.ok) throw new Error(res.status);
        await writeFile(kept, Buffer.from(await res.arrayBuffer()));
      }
      const cut = await sharp(await readFile(kept)).trim().toBuffer();
      for (const [dir, size, quality] of SIZES) {
        await sharp(cut).resize(size, size, { fit: "inside", kernel: "lanczos3", withoutEnlargement: true }).webp({ quality, alphaQuality: 92, effort: 5 }).toFile(join(art, dir, `${job.out}.webp`));
      }
    } catch (e) {
      missing.push(`${job.file} ${e.message}`);
    }
    if (++done % 500 === 0) console.log(`${done} / ${total}`);
  }
}));
console.log(`${total - missing.length} pictures, ${missing.length} missing`);
console.log(missing.join("\n"));
