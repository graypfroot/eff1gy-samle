import raw from "./data/dex.json";
import rawWhere from "./data/where.json";

export interface How { by?: string; lv?: number; item?: string; move?: string; if?: string; region?: string }
export interface Species { n: string; t: string[]; from?: number; was?: string; how?: How; k?: "m" | "l"; noEgg?: 1 }

export const DEX = raw as unknown as (Species | null)[];
export const LAST = DEX.length - 1;
export const REGIONS = [
  { name: "Kanto", a: 1, b: 151 }, { name: "Johto", a: 152, b: 251 }, { name: "Hoenn", a: 252, b: 386 },
  { name: "Sinnoh", a: 387, b: 493 }, { name: "Unova", a: 494, b: 649 }, { name: "Kalos", a: 650, b: 721 },
  { name: "Alola", a: 722, b: 809 }, { name: "Galar", a: 810, b: 905 }, { name: "Paldea", a: 906, b: LAST },
];
export const regionOf = (n: number) => REGIONS.findIndex((r) => n <= r.b);

export const TYPE: Record<string, string> = {
  Normal: "#a8a77a", Fire: "#ee8130", Water: "#6390f0", Electric: "#f7d02c", Grass: "#7ac74c", Ice: "#96d9d6", Fighting: "#e0605a", Poison: "#c46bc2", Ground: "#e2bf65",
  Flying: "#a98ff3", Psychic: "#f9749b", Bug: "#a6b91a", Rock: "#b6a136", Ghost: "#a48bc6", Dragon: "#9a78fd", Dark: "#a68c7c", Steel: "#b7b7ce", Fairy: "#e196bd",
};
// those turn to mud once they're dark enough for white text, so the waves get their own
export const SKY: Record<string, string> = {
  Normal: "#8d8a6e", Fire: "#f0491c", Water: "#2f6cf0", Electric: "#eda400", Grass: "#2fae3a", Ice: "#2bb5c4", Fighting: "#cf2340", Poison: "#a22fc4", Ground: "#d07a2a",
  Flying: "#6f7df2", Psychic: "#f03a86", Bug: "#7fae12", Rock: "#b08a3c", Ghost: "#6a3fc0", Dragon: "#4a35f0", Dark: "#4d4a66", Steel: "#5f86a6", Fairy: "#ea5fae",
};

interface RawGame { label: string; gen: number; has: [number, number][]; eggs?: 1; at: Record<string, [number, number, number][]> }
const WHERE = rawWhere as unknown as { places: string[]; games: Record<string, RawGame> };

export interface Place { name: string; lo: number; hi: number }
export interface GameInfo { id: string; label: string; gen: number; eggs: boolean }
export const GAMES: GameInfo[] = Object.entries(WHERE.games).map(([id, g]) => ({ id, label: g.label, gen: g.gen, eggs: !!g.eggs }));
export const gameInfo = (id: string) => GAMES.find((g) => g.id === id);
export const inGame = (id: string, n: number) => !!WHERE.games[id]?.has.some(([a, b]) => n >= a && n <= b);
export const placesIn = (id: string, n: number): Place[] => (WHERE.games[id]?.at[n] ?? []).map(([p, lo, hi]) => ({ name: WHERE.places[p], lo, hi }));

const AFTER: number[][] = [];
for (let n = 1; n <= LAST; n++) {
  const f = DEX[n]!.from;
  if (f) (AFTER[f] ??= []).push(n);
}
export function after(n: number): number[] {
  return (AFTER[n] ?? []).flatMap((x) => [x, ...after(x)]);
}
export function before(n: number): number[] {
  const out: number[] = [];
  for (let p = DEX[n]!.from; p; p = DEX[p]!.from) out.push(p);
  return out;
}

export const num = (n: number) => String(n).padStart(4, "0");
export const pic = (n: number, shiny: boolean) => `art/${shiny ? "s/" : ""}${n}.webp`;
export const tiny = (n: number, shiny: boolean) => `art/t/${shiny ? "s/" : ""}${n}.webp`;
const HERE = typeof window !== "undefined" && "samle" in window ? "samle://moving" : "moving";
export const reel = (n: number, shiny: boolean) => `${HERE}/${shiny ? "s" : "n"}/${n}.webm`;
