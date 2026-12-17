import type { LinkTarget } from "../eff1gy/src/components/ConsoleSaves";
import { readArca, readBytes, type Read } from "./collect";
import { cleanKey, type View } from "./friends";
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
export interface Library { v: 1; entries: Entry[]; noArca?: boolean; askedMoving?: boolean; profile?: { key: string; cache?: View } }

export const empty = (): Library => ({ v: 1, entries: [] });

export function parse(text: string | null): Library {
  if (!text) return empty();
  try {
    const raw = JSON.parse(text) as Library;
    if (raw?.v !== 1 || !Array.isArray(raw.entries)) return empty();
    return {
      v: 1,
      entries: raw.entries.filter((e) => e && typeof e.key === "string" && ["file", "link", "arca"].includes(e.kind) && Array.isArray(e.read?.held)),
      ...(raw.profile && cleanKey(String(raw.profile.key)) ? { profile: { key: cleanKey(String(raw.profile.key))!, ...(raw.profile.cache?.me ? { cache: raw.profile.cache } : {}) } } : {}),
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
