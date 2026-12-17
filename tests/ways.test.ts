import { describe, expect, it } from "vitest";
import type { Held } from "../src/collect";
import { DEX, GAMES, LAST, placesIn } from "../src/dex";
import { howTo, waysTo, type Source } from "../src/ways";

const id = (s: string) => DEX.findIndex((d) => d?.n === s);
const save = (game: string, ...held: [string, number, string?][]): Source => {
  const g = GAMES.find((x) => x.label === game);
  return { id: game, game, gameId: g?.id ?? "", gen: g?.gen ?? 0, held: held.map(([s, lv, form]): Held => ({ n: id(s), lv, box: "Box 1", ...(form ? { form } : {}) })) };
};
const ask = (name: string, sources: Source[], friends = []) => waysTo(id(name), sources.flatMap((s) => s.held.map((h) => ({ ...h, source: s }))), sources, friends);

describe("ways", () => {
  it("finds the one that's a trade away", () => {
    const [w] = ask("Gengar", [save("X", ["Haunter", 33])]);
    expect(w).toMatchObject({ kind: "evolve", title: "Evolve your Haunter" });
    expect(w.detail).toBe("Trade it. X, Box 1, Lv. 33");
  });
  it("knows when it only needs one more level", () => {
    const [w] = ask("Blastoise", [save("Emerald", ["Wartortle", 12]), save("Platinum", ["Wartortle", 40])]);
    expect(w.detail).toContain("Ready, level it up once. Platinum");
  });
  it("goes through the one in between", () => {
    const [w] = ask("Charizard", [save("Y", ["Charmander", 8])]);
    expect(w.title).toBe("Evolve your Charmander twice");
    expect(w.detail).toContain("First into Charmeleon: reaches it at level 16");
  });
  it("won't evolve something where the next one doesn't exist", () => {
    expect(ask("Sylveon", [save("Platinum", ["Eevee", 20])]).some((w) => w.kind === "evolve")).toBe(false);
    expect(ask("Sylveon", [save("X", ["Eevee", 20])])[0].kind).toBe("evolve");
    // ursaring is fine there, ursaluna isn't
    expect(ask("Ursaluna", [save("HeartGold", ["Teddiursa", 9])]).some((w) => w.kind === "evolve")).toBe(false);
  });
  it("keeps the regional ones apart", () => {
    expect(ask("Obstagoon", [save("Sword", ["Linoone", 40])]).some((w) => w.kind === "evolve")).toBe(false);
    expect(ask("Obstagoon", [save("Sword", ["Linoone", 40, "Galar"])])[0].title).toBe("Evolve your Linoone");
    expect(ask("Persian", [save("Sun", ["Meowth", 30, "Alola"])]).some((w) => w.kind === "evolve")).toBe(true);
  });
  it("uses the place from before the stones", () => {
    expect(howTo(id("Magnezone"), 4)).toContain("magnetic field");
    expect(howTo(id("Magnezone"), 8)).toBe("Use a Thunder Stone");
    expect(howTo(id("Milotic"), 3)).toContain("Beauty");
    expect(howTo(id("Milotic"), 6)).toBe("Trade it holding a Prism Scale");
    expect(howTo(id("Escavalier"), 5)).toBe("Trade it with a Shelmet");
  });
  it("sends you to the right place", () => {
    const [w] = ask("Gible", [save("Platinum")]);
    expect(w).toEqual({ kind: "catch", title: "Wayward Cave", detail: "Platinum, Lv. 17 to 20" });
  });
  it("breeds a baby out of a grown one", () => {
    expect(ask("Pichu", [save("Emerald", ["Raichu", 50])]).some((w) => w.kind === "breed" && w.title === "Breed your Raichu")).toBe(true);
    expect(ask("Charmander", [save("X", ["Charizard", 50])]).some((w) => w.kind === "breed")).toBe(true);
    expect(ask("Pichu", [save("Yellow", ["Raichu", 50])]).some((w) => w.kind === "breed")).toBe(false);
  });
  it("says so when it was only at events or lives somewhere else", () => {
    expect(ask("Victini", [save("Black")])[0].kind).toBe("event");
    expect(ask("Gholdengo", [save("Emerald")])[0]).toMatchObject({ kind: "elsewhere" });
    expect(ask("Gholdengo", [save("Emerald")])[0].detail).toContain("Scarlet");
  });
  it("has an answer for every single one, with nothing and with everything", () => {
    const all = GAMES.map((g) => save(g.label));
    for (let n = 1; n <= LAST; n++) {
      for (const s of [[], all]) {
        const w = waysTo(n, [], s);
        expect(w.length, DEX[n]!.n).toBeGreaterThan(0);
        for (const x of w) expect(x.title + x.detail, DEX[n]!.n).not.toMatch(/undefined|NaN|\[object/);
      }
    }
  });
  it("only mentions places a game has", () => {
    for (const g of GAMES) for (let n = 1; n <= LAST; n++) for (const p of placesIn(g.id, n)) {
      expect(p.name.length).toBeGreaterThan(1);
      expect(p.lo).toBeLessThanOrEqual(p.hi);
    }
  });
});
