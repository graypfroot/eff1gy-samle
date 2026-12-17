import type { LinkTarget } from "../eff1gy/src/components/ConsoleSaves";
import { readArca, readBytes, type Read } from "./collect";
import { LAST } from "./dex";
import { host, type Opened } from "./host";

export interface Entry {
  key: string;
  kind: "file" | "link" | "arca";
  name: string;
  path?: string;
  target?: LinkTarget;
  stamp: string;
  read: Read;
  seen: string;
  gone?: boolean;
}
export interface Pal { name: string; code: string }
export interface Library { v: 1; entries: Entry[]; pals: Pal[]; noArca?: boolean; askedMoving?: boolean }

export const empty = (): Library => ({ v: 1, entries: [], pals: [] });

export function parse(text: string | null): Library {
  if (!text) return empty();
  try {
    const raw = JSON.parse(text) as Library;
    if (raw?.v !== 1 || !Array.isArray(raw.entries)) return empty();
    return {
      v: 1,
      entries: raw.entries.filter((e) => e && typeof e.key === "string" && ["file", "link", "arca"].includes(e.kind) && Array.isArray(e.read?.held)),
      pals: (Array.isArray(raw.pals) ? raw.pals : []).filter((p) => typeof p?.name === "string" && !!fromCode(p.code)),
      ...(raw.noArca ? { noArca: true } : {}),
      ...(raw.askedMoving ? { askedMoving: true } : {}),
    };
  } catch {
    return empty();
  }
}

const now = () => new Date().toISOString();

export async function fromFile(f: Opened): Promise<Entry> {
  const read = await readBytes(f.data, f.name);
  return { key: f.path || `${f.name}:${read.game}:${read.trainer}`, kind: "file", name: f.name, ...(f.path ? { path: f.path } : {}), stamp: f.stamp, read, seen: now() };
}

export async function fromLink(target: LinkTarget): Promise<Entry> {
  const data = await host.linkGet(target);
  const read = await readBytes(data, target.file ?? target.game);
  return { key: `link:${target.console}:${target.media}:${target.id}`, kind: "link", name: target.console, target, stamp: "", read, seen: now() };
}

export const put = (list: Entry[], e: Entry) => (list.some((x) => x.key === e.key) ? list.map((x) => (x.key === e.key ? e : x)) : [...list, e]);

export async function refresh(lib: Library): Promise<Library | null> {
  let changed = false;
  let entries = await Promise.all(lib.entries.map(async (e): Promise<Entry> => {
    if (e.kind !== "file" || !e.path) return e;
    try {
      const f = await host.fresh(e.path, e.gone ? "" : e.stamp);
      if (!f) return e;
      changed = true;
      return await fromFile(f);
    } catch {
      if (e.gone) return e;
      changed = true;
      return { ...e, gone: true };
    }
  }));
  if (!lib.noArca) {
    const had = entries.find((e) => e.kind === "arca");
    try {
      const bank = await host.arca(had?.stamp ?? "");
      if (bank) {
        entries = put(entries, { key: "arca", kind: "arca", name: "Eff1gy Arca", stamp: bank.stamp, read: readArca(bank.text), seen: now() });
        changed = true;
      }
    } catch {
    }
  }
  return changed ? { ...lib, entries } : null;
}

const HEAD = "SAMLE1.";
const BYTES = Math.ceil(LAST / 4);

export function toCode(count: (n: number) => number) {
  const out = new Uint8Array(BYTES);
  for (let n = 1; n <= LAST; n++) out[(n - 1) >> 2] |= Math.min(2, count(n)) << (((n - 1) & 3) * 2);
  return HEAD + btoa(String.fromCharCode(...out)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function fromCode(text: unknown): { has: Set<number>; spare: Set<number> } | null {
  if (typeof text !== "string") return null;
  const m = text.trim().match(/^SAMLE1\.([\w-]+)$/);
  if (!m) return null;
  let bytes: string;
  try {
    bytes = atob(m[1].replace(/-/g, "+").replace(/_/g, "/"));
  } catch {
    return null;
  }
  if (bytes.length !== BYTES) return null;
  const has = new Set<number>(), spare = new Set<number>();
  for (let n = 1; n <= LAST; n++) {
    const v = (bytes.charCodeAt((n - 1) >> 2) >> (((n - 1) & 3) * 2)) & 3;
    if (v) has.add(n);
    if (v > 1) spare.add(n);
  }
  return { has, spare };
}
