import type { UpdateStatus } from "../eff1gy/src/desktop";
import type { LinkTarget } from "../eff1gy/src/components/ConsoleSaves";
import { desktop } from "../eff1gy/src/desktop";
import { links } from "../eff1gy/src/lib/link";

export interface Opened { path: string; name: string; data: Uint8Array; stamp: string }

interface Bridge {
  load(): Promise<string | null>;
  store(text: string): Promise<boolean>;
  openSaves(): Promise<Opened[]>;
  fresh(path: string, stamp: string): Promise<Opened | null | "gone">;
  arca(stamp: string): Promise<{ text: string; stamp: string } | null>;
  moving: {
    state(): Promise<{ bytes: number; have: number; busy: boolean }>;
    get(): Promise<boolean>;
    stop(): Promise<void>;
    onStep(fn: (part: number) => void): () => void;
  };
  restart(): Promise<void>;
  onUpdate(fn: (s: UpdateStatus) => void): void;
  installUpdate(): Promise<void>;
  checkUpdates(): Promise<UpdateStatus>;
  updateState(): Promise<UpdateStatus>;
  version(): Promise<string>;
}

const bridge = (window as unknown as { samle?: Bridge }).samle;
const KEY = "eff1gy-samle";

const pick = () =>
  new Promise<Opened[]>((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.multiple = true;
    input.onchange = async () => resolve(await Promise.all([...(input.files ?? [])].map(async (f) => ({ path: "", name: f.name, stamp: "", data: new Uint8Array(await f.arrayBuffer()) }))));
    input.oncancel = () => resolve([]);
    input.click();
  });

export const host = {
  desktop: !!bridge,
  load: async () => (bridge ? bridge.load() : localStorage.getItem(KEY)),
  store: async (text: string) => (bridge ? bridge.store(text) : (localStorage.setItem(KEY, text), true)),
  openSaves: () => (bridge ? bridge.openSaves() : pick()),
  fresh: async (path: string, stamp: string) => {
    const f = bridge ? await bridge.fresh(path, stamp) : null;
    if (f === "gone") throw new Error("That file isn't there anymore");
    return f;
  },
  arca: async (stamp: string) => (bridge ? bridge.arca(stamp) : null),
  consoles: !!desktop?.linkGet,
  linkGet: (t: LinkTarget) => links.get(t),
  moving: bridge?.moving,
  restart: () => bridge?.restart(),
  onUpdate: (fn: (s: UpdateStatus) => void) => bridge?.onUpdate(fn),
  checkUpdates: async (): Promise<UpdateStatus> => (bridge ? bridge.checkUpdates() : { state: "unavailable" }),
  updateState: async (): Promise<UpdateStatus> => (bridge ? bridge.updateState() : { state: "unavailable" }),
  version: async () => (bridge ? bridge.version() : ""),
  installUpdate: () => bridge?.installUpdate(),
};
