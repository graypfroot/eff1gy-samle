import { existsSync, readFileSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dex = JSON.parse(readFileSync(join(root, "src", "data", "dex.json"), "utf8"));
const API = "https://www.wikidex.net/api.php?";

// spanish names, took me a minute to figure out colmilargo is great tusk
const THERE = {
  29: "nidoranhembra", 32: "nidoranmacho", 412: "burmyplanta", 413: "wormadamplanta", 421: "cherrimencapotado", 422: "shellosoeste", 423: "gastrodonoeste", 487: "giratinamodificada",
  492: "shaymintierra", 550: "basculinroja", 585: "deerlingprimavera", 586: "sawsbuckprimavera", 641: "tornadusavatar", 642: "thundurusavatar", 645: "landorusavatar", 648: "meloettalirica",
  666: "vivillonfloral", 669: "flabeberoja", 670: "floetteroja", 671: "florgesroja", 681: "aegislashescudo", 741: "oricorioapasionado", 745: "lycanrocdiurno", 746: "wishiwashiindividual",
  772: "codigocero", 774: "miniormeteorito", 849: "toxtricityaguda", 892: "urshifubrusco", 905: "enamorusavatar", 925: "mausholdfamiliadecuatro", 931: "squawkabillyverde", 964: "palafiningenua",
  978: "tatsugiricurvada", 982: "dudunsparcebinodular", 984: "colmilargo", 985: "colagrito", 986: "furioseta", 987: "melenaleteo", 988: "reptalada", 989: "pelarena", 990: "ferrodada",
  991: "ferrosaco", 992: "ferropalmas", 993: "ferrocuello", 994: "ferropolilla", 995: "ferropuas", 999: "gimmighoulcofre", 1005: "bramaluna", 1006: "ferropaladin", 1009: "ondulagua",
  1010: "ferroverdor", 1017: "ogerponmascaraturquesa", 1020: "flamariete", 1021: "electrofuria", 1022: "ferromole", 1023: "ferrotesta", 1024: "terapagosnormal",
};
const plain = (s) => s.normalize("NFD").toLowerCase().replace(/[^a-z0-9]/g, "");

async function list(category, tail) {
  const out = new Map();
  for (let more = {}; more; ) {
    const q = new URLSearchParams({ action: "query", generator: "categorymembers", gcmtitle: `Categoría:${category}`, gcmtype: "file", gcmlimit: "500", prop: "imageinfo", iiprop: "url", format: "json", ...more });
    const d = await (await fetch(API + q)).json();
    for (const p of Object.values(d.query?.pages ?? {})) if (p.title.endsWith(tail)) out.set(plain(p.title.slice(8, -tail.length)), p.imageinfo[0].url);
    more = d.continue ?? null;
  }
  return out;
}

const sets = [
  ["n", await list("Sprites animados de Pokémon HOME", " HOME.webm")],
  ["s", await list("Sprites animados variocolores de Pokémon HOME", " HOME variocolor.webm")],
];
const want = (process.argv[2] ?? "1-1025").split(",").flatMap((r) => { const [a, b] = r.split("-").map(Number); return Array.from({ length: (b || a) - a + 1 }, (_, i) => a + i); });
const queue = [], missing = [];
for (const [dir, all] of sets) {
  await mkdir(join(root, "public", "moving", "hd", dir), { recursive: true });
  for (const n of want) {
    const url = all.get(THERE[n] ?? plain(dex[n].n));
    if (url) queue.push({ url, file: join(root, "public", "moving", "hd", dir, `${n}.webm`) });
    else missing.push(`${dir} ${n} ${dex[n].n}`);
  }
}
await Promise.all(Array.from({ length: 4 }, async () => {
  for (let j; (j = queue.shift()); ) {
    if (existsSync(j.file)) continue;
    const res = await fetch(j.url);
    if (res.ok) await writeFile(j.file, Buffer.from(await res.arrayBuffer()));
    else missing.push(`${j.url} ${res.status}`);
  }
}));
console.log(`${missing.length} missing`, missing.join(", "));
