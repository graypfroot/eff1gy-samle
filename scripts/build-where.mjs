import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const data = (f) => JSON.parse(readFileSync(join(root, "eff1gy", "src", "data", `${f}.json`), "utf8"));
const dex = JSON.parse(readFileSync(join(root, "src", "data", "dex.json"), "utf8"));
const enc = data("encounters"), spots = data("spots");
const MAX = 1025;

const GAMES = {
  red: ["Red", 1, "gen1"], blue: ["Blue", 1, "gen1"], yellow: ["Yellow", 1, "gen1"], gold: ["Gold", 2, "gen2"], silver: ["Silver", 2, "gen2"], c2: ["Crystal", 2, "gen2"],
  2: ["Ruby", 3, "gen3"], 1: ["Sapphire", 3, "gen3"], 3: ["Emerald", 3, "gen3"], 4: ["FireRed", 3, "gen3"], 5: ["LeafGreen", 3, "gen3"],
  10: ["Diamond", 4, "gen4"], 11: ["Pearl", 4, "gen4"], 12: ["Platinum", 4, "gen4"], 7: ["HeartGold", 4, "gen4"], 8: ["SoulSilver", 4, "gen4"],
  21: ["Black", 5, "gen5"], 20: ["White", 5, "gen5"], 23: ["Black 2", 5, "gen5"], 22: ["White 2", 5, "gen5"],
  24: ["X", 6, "gen6"], 25: ["Y", 6, "gen6"], 27: ["Omega Ruby", 6, "gen6"], 26: ["Alpha Sapphire", 6, "gen6"],
  30: ["Sun", 7, "gen7"], 31: ["Moon", 7, "gen7"], 32: ["Ultra Sun", 7, "gen7"], 33: ["Ultra Moon", 7, "gen7"],
  42: ["Let's Go, Pikachu!", 7, "lgpe"], 43: ["Let's Go, Eevee!", 7, "lgpe"], 44: ["Sword", 8, "swsh"], 45: ["Shield", 8, "swsh"],
  48: ["Brilliant Diamond", 8, "bdsp"], 49: ["Shining Pearl", 8, "bdsp"], 47: ["Legends: Arceus", 8, "pla"],
  50: ["Scarlet", 9, "sv"], 51: ["Violet", 9, "sv"], 52: ["Legends: Z-A", 9, "za"],
};
const NO_EGGS = new Set(["red", "blue", "yellow", "42", "43", "47", "52"]);
const GIVEN = { 386: [26, 27], 251: ["c2"], 490: [47], 491: [47], 492: [47], 647: [44, 45], 648: [], 151: [48, 49], 385: [48, 49], 489: [47, 7, 8, 10, 11, 12], 808: [], 809: [], 893: [], 1025: [] };

const places = [], index = new Map();
const place = (name) => {
  if (!index.has(name)) index.set(name, places.push(name) - 1);
  return index.get(name);
};
const games = {};
for (const [id, [label, gen, file]] of Object.entries(GAMES)) {
  const d = data(file);
  const names = d.locations;
  const at = {};
  const put = (sp, name, lo, hi) => {
    if (!sp || !name || /mystery zone|far-?away|^-+$|^\s*$/i.test(name)) return;
    if (dex[sp].k === "m" && !(GIVEN[sp] ?? []).map(String).includes(id)) return;
    const wide = lo <= 1 && hi >= 100;
    (at[sp] ??= []).push([name, wide ? 0 : lo, wide ? 0 : hi]);
  };
  games[id] = { label, gen, has: d.species.map((s, i) => (s ? i : 0)).filter(Boolean), ...(NO_EGGS.has(id) ? {} : { eggs: 1 }), at, put, names };
}

const gen8 = (id) => id === "44" || id === "45";
const nameOf = (id, loc) => games[id].names[loc] ?? "";
for (const [id, table] of Object.entries(enc.games)) {
  if (!games[id]) continue;
  const anywhere = id === "44" || id === "45" ? "Max Lair" : id === "42" || id === "43" ? "Gift" : "Roaming";
  for (const [loc, list] of Object.entries(table)) for (const [sp, lo, hi] of list) games[id].put(sp, loc === "*" ? anywhere : gen8(id) && lo === 15 && hi === 70 ? "Max Raid dens" : nameOf(id, loc), lo, hi);
}
for (const [id, list] of Object.entries(spots)) {
  if (!games[id]) continue;
  for (const [key, s] of Object.entries(list)) {
    if (!s) continue;
    const sp = +key.split("-")[0];
    // had charizard living in lumiose city for a while, it just remembers where it was caught as a baby
    if (dex[sp].from) {
      const here = id === "50" || id === "51" ? enc.sv.regions[enc.sv.places[s[0]]] : null;
      if (!here?.some(([x, lo, hi]) => x === sp && s[1] >= lo && s[2] <= hi)) continue;
    }
    games[id].put(sp, nameOf(id, s[0]), s[1], s[2]);
  }
}
for (const [a, b, old] of [["48", "49", "10"], ["49", "48", "11"]]) for (const [sp, list] of Object.entries(games[b].at)) if (!games[a].at[sp] && spots[a]?.[sp] !== 0 && games[old].at[sp]) games[a].at[sp] = list;
const LANDS = { paldea: "Paldea", su1: "Kitakami", su2: "Blueberry Academy" };
for (const id of ["50", "51"]) for (const [r, list] of Object.entries(enc.sv.regions)) for (const [sp, lo, hi] of list) {
  if (spots[id]?.[sp] === 0) continue;
  if (!games[id].at[sp]?.length || games[id].at[sp].every(([n]) => Object.values(LANDS).includes(n))) games[id].put(sp, LANDS[r], lo, hi);
}

const work = join(tmpdir(), "eff1gy-pret");
function repo(name, paths) {
  const dir = join(work, name);
  if (!existsSync(dir)) execFileSync("git", ["clone", "-q", "--depth", "1", "--filter=blob:none", "--sparse", `https://github.com/pret/${name}.git`, dir]);
  execFileSync("git", ["-C", dir, "sparse-checkout", "set", "--no-cone", ...paths]);
  return dir;
}
const flat = (n) => n.toLowerCase().replace(/♀/g, "f").replace(/♂/g, "m").replace(/[^a-z0-9]/g, "");
const bySlug = new Map(dex.slice(1).map((d, i) => [flat(d.n), i + 1]));
const mon = (name) => bySlug.get(flat(name.replace(/__/g, "_"))) ?? { farfetchd: 83, mrmime: 122, nidoranf: 29, nidoranm: 32 }[flat(name)] ?? 0;
const unknown = new Set();
const known = (name) => { const n = mon(name); if (!n && !/NO_MON|^0$/.test(name)) unknown.add(name); return n; };
function version(text, name) {
  const out = [], stack = [];
  for (const l of text.split("\n")) {
    const t = l.trim();
    const mine = (c) => new RegExp(`DEF\\(_${name}\\)`, "i").test(c) !== /^!/.test(c);
    const open = t.match(/^if\s+(.+)/i), next = t.match(/^elif\s+(.+)/i);
    if (open) { stack.push(mine(open[1])); continue; }
    if (next) { stack.pop(); stack.push(mine(next[1])); continue; }
    if (/^else\b/i.test(t)) { stack.push(!stack.pop()); continue; }
    if (/^endc\b/i.test(t)) { stack.pop(); continue; }
    if (!stack.includes(false)) out.push(l);
  }
  return out.join("\n");
}

const PLACE1 = { CeruleanCave: "Cerulean Cave", DiglettsCave: "Diglett's Cave", MtMoon: "Mt. Moon", PokemonMansion: "Pokémon Mansion", PokemonTower: "Pokémon Tower", SeafoamIslands: "Seafoam Islands", VictoryRoad: "Victory Road", ViridianForest: "Viridian Forest", RockTunnel: "Rock Tunnel", PowerPlant: "Power Plant", SafariZone: "Safari Zone" };
const pretty1 = (f) => {
  const r = f.match(/^Route(\d+)/);
  return r ? `Route ${r[1]}` : PLACE1[Object.keys(PLACE1).find((k) => f.startsWith(k))] ?? f.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/\s*B?\d+F$/, "");
};
const pretty2 = (f) => pretty1(f.split("_").map((w) => w[0] + w.slice(1).toLowerCase()).join(""));
for (const [name, versions] of [["pokered", ["red", "blue"]], ["pokeyellow", ["yellow"]]]) {
  const dir = repo(name, ["/data/wild/"]);
  for (const v of versions) {
    for (const f of readdirSync(join(dir, "data/wild/maps"))) {
      const text = version(readFileSync(join(dir, "data/wild/maps", f), "utf8"), v);
      for (const [, lv, sp] of text.matchAll(/^\s*db\s+(\d+),\s*([A-Z_0-9]+)/gm)) games[v].put(known(sp), pretty1(f.replace(/\.asm$/, "")), +lv, +lv);
    }
    const good = readFileSync(join(dir, "data/wild/good_rod.asm"), "utf8");
    for (const [, lv, sp] of good.matchAll(/^\s*db\s+(\d+),\s*([A-Z_]+)/gm)) games[v].put(known(sp), "Good Rod", +lv, +lv);
    const rod = readFileSync(join(dir, "data/wild/super_rod.asm"), "utf8");
    if (v === "yellow") for (const [, map, list] of rod.matchAll(/^\s*db\s+([A-Z_0-9]+),\s*(.+)$/gm)) for (const [, sp, lv] of list.matchAll(/([A-Z_]+),\s*(\d+)/g)) games[v].put(known(sp), pretty2(map), +lv, +lv);
    else {
      const groups = Object.fromEntries([...rod.matchAll(/^\.?(\w+):\s*\n([\s\S]*?)(?=^\.?\w+:|(?![\s\S]))/gm)].map((m) => [m[1], [...m[2].matchAll(/db\s+(\d+),\s*([A-Z_]+)/g)].map((x) => [+x[1], x[2]])]));
      for (const [, map, g] of rod.matchAll(/(?:dbw|super_rod_map|db)\s+([A-Z_0-9]+),\s*\.?(\w+)/g)) for (const [lv, sp] of groups[g] ?? []) games[v].put(known(sp), pretty2(map), lv, lv);
    }
  }
}
const give = (ids, rows) => ids.forEach((id) => rows.forEach(([sp, where, lv]) => games[id].put(sp, where, lv, lv)));
give(["red", "blue", "yellow"], [
  [133, "Celadon City", 25], [106, "Saffron City", 30], [107, "Saffron City", 30], [131, "Silph Co.", 15], [138, "Cinnabar Island", 30], [140, "Cinnabar Island", 30], [142, "Cinnabar Island", 30],
  [143, "Route 12", 30], [143, "Route 16", 30], [144, "Seafoam Islands", 50], [145, "Power Plant", 50], [146, "Victory Road", 50], [150, "Cerulean Cave", 70], [129, "Route 4", 5],
]);
give(["red", "blue"], [[1, "Pallet Town", 5], [4, "Pallet Town", 5], [7, "Pallet Town", 5], [137, "Celadon Game Corner", 26], [122, "Route 2", 0], [124, "Cerulean City", 0], [83, "Vermilion City", 0], [108, "Route 18", 0]]);
give(["yellow"], [[25, "Pallet Town", 5], [1, "Cerulean City", 10], [4, "Route 24", 10], [7, "Vermilion City", 10], [137, "Celadon Game Corner", 26]]);

{
  const dir = repo("pokegold", ["/data/wild/", "/data/maps/maps.asm", "/constants/map_constants.asm"]);
  const read = (f) => readFileSync(join(dir, f), "utf8");
  const consts = [...read("constants/map_constants.asm").matchAll(/^\s*map_const\s+(\w+)/gm)].map((x) => x[1]);
  const rows = [...read("data/maps/maps.asm").matchAll(/^\s*map\s+(\w+),\s*\w+,\s*(\w+),\s*LANDMARK_(\w+),\s*[^,]+,\s*\w+,\s*\w+,\s*(FISHGROUP_\w+)/gm)];
  if (consts.length !== rows.length) throw new Error(`gold maps ${consts.length} vs ${rows.length}`);
  const SMALL = new Set(["Of"]);
  const mark = (m) => ({ MT_MOON: "Mt. Moon", MT_MORTAR: "Mt. Mortar", MT_SILVER: "Mt. Silver", SILVER_CAVE: "Silver Cave", DIGLETTS_CAVE: "Diglett's Cave", DRAGONS_DEN: "Dragon's Den", RUINS_OF_ALPH: "Ruins of Alph", WHIRL_ISLANDS: "Whirl Islands", TIN_TOWER: "Tin Tower" }[m] ?? m.split("_").map((w) => w[0] + w.slice(1).toLowerCase()).map((w) => (SMALL.has(w) ? w.toLowerCase() : w)).join(" "));
  const where = new Map(rows.map(([, name, env, m, fish], i) => [consts[i], { name, env, m: mark(m), fish }]));
  const byName = new Map([...where.values()].map((w) => [w.name, w]));
  for (const v of ["gold", "silver"]) {
    const G = (at, sp, lo, hi) => at && games[v].put(known(sp), at, lo, hi);
    for (const f of ["johto_grass", "kanto_grass", "swarm_grass", "johto_water", "kanto_water", "swarm_water"]) {
      if (!existsSync(join(dir, `data/wild/${f}.asm`))) continue;
      const extra = f.endsWith("water") ? 4 : 0;
      for (const b of version(read(`data/wild/${f}.asm`), v).split(/^\s*(?:def_\w+_wildmons|map_id)\s+/m).slice(1)) {
        const at = where.get(b.match(/^(\w+)/)[1])?.m;
        for (const [, lv, sp] of b.matchAll(/^\s*db\s+(\d+),\s*(\w+)\s*(?:;.*)?$/gm)) G(at, sp, +lv, +lv + extra);
      }
    }
    const trees = version(read("data/wild/treemons.asm"), v), sets = {};
    for (const [, name, body] of trees.matchAll(/^TreeMonSet_(\w+):([\s\S]*?)(?=^TreeMonSet_|(?![\s\S]))/gm)) sets[name.toLowerCase()] = [...body.matchAll(/^\s*db\s+\d+,\s*(\w+),\s*(\d+)/gm)].map((x) => [x[1], +x[2]]);
    for (const [, map, set] of read("data/wild/treemon_maps.asm").matchAll(/^\s*treemon_map\s+(\w+),\s*TREEMON_SET_(\w+)/gm)) for (const [sp, lv] of sets[set.toLowerCase()] ?? []) G(where.get(map)?.m, sp, lv, lv);
    for (const [, sp, lo, hi] of version(read("data/wild/bug_contest_mons.asm"), v).matchAll(/^\s*db\s+\d+,\s*(\w+),\s*(\d+),\s*(\d+)/gm)) G("National Park", sp, +lo, +hi);
  }
  void byName;
  const gs = ["gold", "silver"];
  give(gs, [
    [152, "New Bark Town", 5], [155, "New Bark Town", 5], [158, "New Bark Town", 5], [175, "Violet City", 5], [185, "Route 36", 20], [130, "Lake of Rage", 30], [143, "Vermilion City", 50], [133, "Goldenrod City", 20],
    [236, "Mt. Mortar", 10], [147, "Dragon's Den", 10], [213, "Cianwood City", 15], [243, "Roaming", 40], [244, "Roaming", 40], [245, "Roaming", 40], [101, "Team Rocket HQ", 23], [131, "Union Cave", 20], [204, "Azalea Town", 10],
  ]);
  give(["gold"], [[250, "Tin Tower", 40], [249, "Whirl Islands", 70]]);
  give(["silver"], [[249, "Whirl Islands", 40], [250, "Tin Tower", 70]]);
  for (const id of gs) for (const [sp, list] of Object.entries(games.c2.at)) if (!games[id].at[sp] && [60, 61, 72, 73, 90, 98, 99, 116, 117, 118, 119, 120, 129, 130, 170, 171, 211, 222, 223, 224, 226].includes(+sp)) games[id].at[sp] = list;
}

const LATER = new Set(["Roaming", "Max Raid dens", "Friend Safari", "Max Lair"]);
const squash = (list) => {
  const by = new Map();
  for (const [n, lo, hi] of list) {
    const s = by.get(n);
    if (!s) by.set(n, [lo, hi]);
    else if (lo) { s[0] = s[0] ? Math.min(s[0], lo) : lo; s[1] = Math.max(s[1], hi); }
  }
  return [...by].map(([n, [lo, hi]]) => [n, lo, hi]).sort((a, b) => LATER.has(a[0]) - LATER.has(b[0]) || (a[1] || 101) - (b[1] || 101) || a[0].length - b[0].length).slice(0, 4).map(([n, lo, hi]) => [place(n), lo, hi]);
};
const ranges = (list) => list.reduce((o, n) => { const l = o.at(-1); if (l && l[1] === n - 1) l[1] = n; else o.push([n, n]); return o; }, []);
const out = {};
for (const [id, g] of Object.entries(games)) out[id] = { label: g.label, gen: g.gen, has: ranges(g.has.filter((n) => n <= MAX)), ...(g.eggs ? { eggs: 1 } : {}), at: Object.fromEntries(Object.entries(g.at).map(([sp, l]) => [sp, squash(l)])) };
const text = JSON.stringify({ places, games: out });
writeFileSync(join(root, "src", "data", "where.json"), text);
console.log(`${(text.length / 1024).toFixed(0)} KB, ${places.length} places`, Object.entries(out).map(([, g]) => `${g.label} ${Object.keys(g.at).length}`).join(", "));
if (unknown.size) console.log("unknown", [...unknown]);
const any = new Set(Object.values(out).flatMap((g) => Object.keys(g.at).map(Number)));
const from = (n) => { for (let k = n; k; k = dex[k].from) if (any.has(k)) return true; return false; };
const lost = dex.map((d, n) => (d && !from(n) ? `${n} ${d.n}${d.k ? ` (${d.k})` : ""}` : "")).filter(Boolean);
console.log(lost.length, "with no place at all:", lost.join(", "));
const show = (id, n) => console.log(out[id].label, dex[n].n, (out[id].at[n] ?? []).map(([p, a, b]) => `${places[p]} ${a}-${b}`).join(" | "));
show("red", 25); show("yellow", 16); show("silver", 37); show("gold", 161); show("2", 280); show("12", 443); show("21", 570); show("25", 447); show("44", 878); show("47", 133); show("50", 921); show("52", 447); show("c2", 133);
