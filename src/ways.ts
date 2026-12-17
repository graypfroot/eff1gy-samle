import { DEX, GAMES, after, before, gameInfo, inGame, placesIn, type How, type Place } from "./dex";
import type { Held } from "./collect";

export interface Source { id: string; game: string; gameId: string; gen: number; held: Held[] }
export interface Owned extends Held { source: Source }
export interface Friend { name: string; has: Set<number>; spare: Set<number> }

export interface Way {
  kind: "evolve" | "catch" | "breed" | "friend" | "elsewhere" | "event";
  title: string;
  detail: string;
}

const OLD: Record<number, [to: number, how: string]> = {
  462: [7, "Level it up in a special magnetic field"], 476: [7, "Level it up in a special magnetic field"], 738: [7, "Level it up in a special magnetic field"],
  470: [7, "Level it up near a Moss Rock"], 471: [7, "Level it up near an Ice Rock"], 740: [7, "Level it up at Mount Lanakila"], 350: [4, "Level it up with high Beauty"],
};

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

export function howTo(n: number, gen: number, level = 0): string {
  const old = OLD[n];
  if (old && gen && gen <= old[0]) return old[1];
  const h: How = DEX[n]!.how ?? {};
  const when = h.if ? ` ${h.if}` : "";
  if (h.by === "trade") return h.item ? `Trade it holding a ${h.item}` : `Trade it${when}`;
  if (h.by === "useItem") return `Use a ${h.item}${when}`.replace(/\ba ([AEIOU])/, "an $1");
  if (h.by === "levelFriendship") return `Level it up with high friendship${when}`;
  if (h.by === "levelMove") return `Level it up knowing ${h.move}${when}`;
  if (h.by === "levelHold") return `Level it up holding a ${h.item}${when}`.replace(/\ba ([AEIOU])/, "an $1");
  if (h.by === "levelExtra") return `Level it up${when}`;
  if (h.by === "other") return cap(h.if ?? "Evolve it");
  if (h.lv) return level >= h.lv ? `Ready, level it up once${when}` : `Reaches it at level ${h.lv}${when}`;
  return "Evolve it";
}

export const levels = (p: Place) => (p.lo ? (p.lo === p.hi ? `Lv. ${p.lo}` : `Lv. ${p.lo} to ${p.hi}`) : "");
const at = (game: string, p: Place) => [game, levels(p)].filter(Boolean).join(", ");
const whose = (o: Owned) => `${o.source.game}, ${o.box}, Lv. ${o.lv}`;

// galar's obstagoon doesn't come out of a normal linoone
const fits = (n: number, o: Owned) => {
  const was = DEX[n]!.was;
  const region = o.form?.match(/Alola|Galar|Hisui|Paldea/)?.[0];
  return was ? region === was : !region || !/^(Galar|Hisui|Paldea)/.test(region) || !after(o.n).some((x) => DEX[x]!.was);
};

const breeds = (n: number) => DEX[n]!.k !== "l" && DEX[n]!.k !== "m" && n !== 132;
const first = (n: number) => before(n).at(-1) ?? n;

export function waysTo(n: number, owned: Owned[], sources: Source[], friends: Friend[] = []): Way[] {
  const name = DEX[n]!.n;
  const out: (Way & { rank: number })[] = [];
  const mine = [...new Map(sources.filter((s) => s.gameId).map((s) => [s.gameId, s])).values()];

  const line = before(n);
  line.forEach((p, steps) => {
    const next = steps ? line[steps - 1] : n;
    const can = owned.filter((o) => o.n === p && fits(next, o) && (!o.source.gameId || inGame(o.source.gameId, n)));
    if (!can.length) return;
    const need = DEX[next]!.how?.lv ?? 0;
    const o = [...can].sort((a, b) => Number(b.lv >= need) - Number(a.lv >= need) || b.lv - a.lv)[0];
    const how = howTo(next, o.source.gen, o.lv);
    out.push({
      kind: "evolve", rank: (need && o.lv >= need ? 0 : 1) + steps * 1.4,
      title: steps ? `Evolve your ${DEX[p]!.n} twice` : `Evolve your ${DEX[p]!.n}`,
      detail: `${steps ? `First into ${DEX[next]!.n}: ${how[0].toLowerCase()}${how.slice(1)}` : how}. ${whose(o)}`,
    });
  });
  for (const w of out) if (w.title.endsWith("twice") && line.length < 2) w.title = w.title.replace(" twice", "");

  const spots = mine.flatMap((s) => placesIn(s.gameId, n).slice(0, 2).map((p) => ({ s, p }))).sort((a, b) => Number(!a.p.lo) - Number(!b.p.lo) || a.p.lo - b.p.lo);
  const seen = new Set<string>();
  for (const { s, p } of spots) {
    if (seen.has(s.gameId) || seen.size >= 2) continue;
    seen.add(s.gameId);
    out.push({ kind: "catch", rank: 2 + seen.size * 0.1, title: p.name === "Gift" ? "It's a gift" : p.name === "Roaming" ? "It roams around" : p.name, detail: at(s.game, p) });
  }

  if (breeds(n)) {
    const egg = first(n);
    const family = [egg, ...after(egg)];
    const parent = owned.filter((o) => family.includes(o.n) && !DEX[o.n]!.noEgg && !before(n).includes(o.n) && o.source.gameId && gameInfo(o.source.gameId)?.eggs && inGame(o.source.gameId, n));
    if (parent.length) {
      const o = parent[0];
      out.push({ kind: "breed", rank: 3, title: `Breed your ${DEX[o.n]!.n}`, detail: `${egg === n ? "" : `Hatches ${DEX[egg]!.n}, then evolve it. `}${whose(o)}` });
    }
  }

  if (!seen.size && !out.some((w) => w.kind === "evolve")) {
    for (const [i, p] of line.entries()) {
      const hit = mine.flatMap((s) => (inGame(s.gameId, n) ? placesIn(s.gameId, p).slice(0, 1).map((q) => ({ s, q })) : [])).sort((a, b) => (a.q.lo || 101) - (b.q.lo || 101))[0];
      if (!hit) continue;
      const next = i ? line[i - 1] : n;
      const how = howTo(next, hit.s.gen);
      out.push({ kind: "catch", rank: 4 + i * 0.1, title: `Catch ${DEX[p]!.n} and evolve it`, detail: `${hit.q.name}, ${at(hit.s.game, hit.q)}. ${i ? `Into ${DEX[next]!.n} first` : how}` });
      break;
    }
  }

  for (const f of friends) if (f.has.has(n)) out.push({ kind: "friend", rank: f.spare.has(n) ? 1.5 : 5, title: f.spare.has(n) ? `${f.name} has a spare` : `${f.name} has one`, detail: "Trade with them in Eff1gy Bytte" });

  if (!out.some((w) => w.kind === "evolve" || w.kind === "catch" || w.kind === "breed")) {
    const there = GAMES.filter((g) => placesIn(g.id, n).length || line.some((p) => inGame(g.id, n) && placesIn(g.id, p).length)).reverse();
    if (there.length) out.push({ kind: "elsewhere", rank: 8, title: "Not in your games", detail: list(there.slice(0, 5).map((g) => g.label), there.length - 5) });
    else out.push({ kind: "event", rank: 9, title: "Event only", detail: `${name} was only ever handed out` });
  }
  return out.sort((a, b) => a.rank - b.rank).slice(0, 4).map(({ rank, ...w }) => (void rank, w));
}

const list = (names: string[], more: number) => (more > 0 ? `${names.join(", ")} and ${more} more` : names.length > 1 ? `${names.slice(0, -1).join(", ")} or ${names.at(-1)}` : names[0]);
