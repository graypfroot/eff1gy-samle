import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";
import { readBytes } from "../src/collect";
import { DEX, LAST } from "../src/dex";
import { waysTo } from "../src/ways";

const dir = process.env.EFF1GY_SAVES;
const files = (d: string): string[] => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? files(p) : [p]; });

it.skipIf(!dir)("reads every real save and has an answer for everything missing", async () => {
  const games: Record<string, number> = {};
  let held = 0, ways = 0;
  for (const f of files(dir!)) {
    if (statSync(f).size > 64 << 20) continue;
    let r;
    try {
      r = await readBytes(new Uint8Array(readFileSync(f)), f);
    } catch (e) {
      if (/Unrecognized|empty/.test(String(e))) continue;
      throw new Error(`${f}: ${e}`);
    }
    games[`${r.game}${r.id ? "" : " (?)"}`] = (games[`${r.game}${r.id ? "" : " (?)"}`] ?? 0) + 1;
    held += r.held.length;
    for (const h of r.held) expect(DEX[h.n], f).toBeTruthy();
    const source = { id: f, game: r.game, gameId: r.id, gen: r.gen, held: r.held };
    const owned = r.held.map((h) => ({ ...h, source }));
    const have = new Set(r.held.map((h) => h.n));
    for (let n = 1; n <= LAST; n += 7) {
      if (have.has(n)) continue;
      const w = waysTo(n, owned, [source]);
      ways += w.length;
      expect(w.length).toBeGreaterThan(0);
      for (const x of w) expect(x.title + x.detail).not.toMatch(/undefined|NaN/);
    }
  }
  console.log(games, held, "pokemon", ways, "ways");
  expect(held).toBeGreaterThan(1000);
}, 600000);
