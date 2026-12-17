import { openSave, PARTY, type SaveFile } from "../eff1gy/src/lib";
import { GAMES, LAST } from "./dex";

export interface Held {
  n: number;
  form?: string;
  lv: number;
  shiny?: boolean;
  box: string;
  nick?: string;
}

export interface Read {
  game: string;
  id: string;
  gen: number;
  trainer: string;
  held: Held[];
}

const SAYS: [RegExp, string][] = [
  [/^Yellow/, "yellow"], [/^Red/, "red"], [/^Gold/, "gold"], [/^Crystal/, "c2"],
];

export function gameOf(save: SaveFile): { id: string; label: string } {
  if (save.gen <= 2) {
    const id = SAYS.find(([r]) => r.test(save.game))?.[1] ?? "";
    return { id, label: save.game };
  }
  const id = String(save.ownGame);
  const known = GAMES.find((g) => g.id === id);
  return known ? { id, label: known.label } : { id: "", label: save.game };
}

export function readSave(save: SaveFile): Read {
  const { id, label } = gameOf(save);
  const held: Held[] = [];
  for (const [m, at] of save.all()) {
    if (m.bad || m.isEgg || m.species < 1 || m.species > LAST) continue;
    const form = m.form ? save.formOptions(m).find(([v]) => v === m.form)?.[1] : undefined;
    held.push({
      n: m.species,
      lv: m.level,
      box: at.box === PARTY ? "Party" : save.boxes[at.box].name || `Box ${at.box + 1}`,
      ...(form ? { form } : {}),
      ...(save.gen >= 2 && save.isShiny(m) ? { shiny: true } : {}),
      ...(m.isNicknamed && m.nickname ? { nick: m.nickname } : {}),
    });
  }
  return { game: label, id, gen: save.gen, trainer: save.trainer.name, held };
}

export const readBytes = async (data: Uint8Array, name: string) => readSave(await openSave(data, name));

export function readArca(text: string): Read {
  const raw = JSON.parse(text) as { app?: string; v?: number; boxes?: { name?: string; slots?: unknown[] }[]; held?: unknown[] };
  if (raw?.app !== "eff1gy-arca" || raw.v !== 1 || !Array.isArray(raw.boxes)) throw new Error("This isn't an Arca bank");
  const held: Held[] = [];
  const add = (e: unknown, box: string) => {
    const x = e as { egg?: boolean; portable?: { species?: number; level?: number; shiny?: boolean; formLabel?: string; nickname?: string; defaultName?: boolean } } | null;
    const p = x?.portable;
    if (!p || x.egg || !Number.isInteger(p.species) || p.species! < 1 || p.species! > LAST) return;
    held.push({
      n: p.species!, lv: Number(p.level) || 1, box,
      ...(typeof p.formLabel === "string" ? { form: p.formLabel } : {}),
      ...(p.shiny === true ? { shiny: true } : {}),
      ...(!p.defaultName && typeof p.nickname === "string" && p.nickname ? { nick: p.nickname.slice(0, 24) } : {}),
    });
  };
  raw.boxes.forEach((b, i) => (b?.slots ?? []).forEach((e) => add(e, typeof b.name === "string" && b.name ? b.name : `Box ${i + 1}`)));
  (Array.isArray(raw.held) ? raw.held : []).forEach((e) => add(e, "Waiting"));
  return { game: "Eff1gy Arca", id: "", gen: 0, trainer: "", held };
}
