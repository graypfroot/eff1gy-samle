import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { isStill, readingTime, useAccess, useStill, useZoomKeys } from "../eff1gy/src/access";
import { AccessDialog } from "../eff1gy/src/components/Access";
import { ConsoleSaves } from "../eff1gy/src/components/ConsoleSaves";
import { Dialog } from "../eff1gy/src/components/Dialog";
import { EmuSaves } from "../eff1gy/src/components/EmuSaves";
import { Icon } from "../eff1gy/src/components/Icon";
import { Toasts, type Toast } from "../eff1gy/src/components/Toasts";
import { DEX, LAST, REGIONS, SKY, TYPE, num, pic, reel } from "./dex";
import { host } from "./host";
import { useMoving } from "./Moving";
import { empty, fromCode, fromFile, fromLink, parse, put, refresh, toCode, type Entry, type Library } from "./library";
import { ribbon } from "./ribbon";
import { everyone, find, makeStrip } from "./strip";
import { waysTo, type Owned, type Source } from "./ways";

type Open = "games" | "add" | "friends" | "access" | null;

const sourceOf = (e: Entry): Source => ({ id: e.key, game: e.read.game, gameId: e.read.id, gen: e.read.gen, held: e.read.held });
const say = (e: unknown) => (e instanceof Error ? e.message : String(e));
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

// five level 1 magikarp in one box is one line
const levelsOf = (lv: number[]) => {
  const lo = Math.min(...lv), hi = Math.max(...lv);
  return `${lv.length > 1 ? `${lv.length} at ` : ""}Lv. ${lo === hi ? lo : `${lo} to ${hi}`}`;
};

function Reel({ n, shiny, have }: { n: number; shiny: boolean; have: boolean }) {
  const still = useStill();
  const [flat, setFlat] = useState(true);
  const video = useRef<HTMLVideoElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const v = video.current!;
    setFlat(true);
    if (still) return;
    v.onloadeddata = () => { setFlat(false); void v.play().catch(() => {}); };
    v.onerror = () => setFlat(true);
    v.src = reel(n, shiny);
    return () => { v.onloadeddata = v.onerror = null; v.removeAttribute("src"); v.load(); };
  }, [n, shiny, still]);
  useEffect(() => {
    if (!still) frame.current?.animate([{ opacity: 0, transform: "translateY(12px) scale(.98)" }, { opacity: 1, transform: "none" }], { duration: 260, easing: "cubic-bezier(.2,.7,.2,1)" });
  }, [n, shiny, still]);
  return (
    <div className={`sm-big${have ? "" : " none"}`} ref={frame}>
      <video ref={video} muted loop playsInline hidden={flat} aria-hidden tabIndex={-1} />
      {flat && <img src={pic(n, shiny)} alt="" draggable={false} />}
    </div>
  );
}

export function App() {
  const [lib, setLib] = useState<Library>(empty);
  const [ready, setReady] = useState(false);
  const [picked, setPicked] = useState(1);
  const [region, setRegion] = useState(0);
  const [shinies, setShinies] = useState(false);
  const [missing, setMissing] = useState(false);
  const [open, setOpen] = useState<Open>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  const [update, setUpdate] = useState<{ version: string; mac?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const still = useStill();
  useAccess();
  useZoomKeys();

  const tell = useCallback((text: string, err = false) => setToast({ id: Date.now(), text, err }), []);
  useEffect(() => {
    if (!toast) return;
    const ms = readingTime(toast.text, 3000);
    if (ms === Infinity) return;
    const t = setTimeout(() => setToast(null), ms);
    return () => clearTimeout(t);
  }, [toast]);

  const latest = useRef(lib);
  const keep = useCallback((next: Library, quiet = false) => {
    const had = new Set(latest.current.entries.flatMap((e) => e.read.held.map((h) => h.n)));
    latest.current = next;
    setLib(next);
    void host.store(JSON.stringify(next));
    if (quiet) return;
    const fresh = [...new Set(next.entries.flatMap((e) => e.read.held.map((h) => h.n)))].filter((n) => !had.has(n));
    if (!fresh.length) return;
    tell(fresh.length <= 3 ? `New: ${fresh.map((n) => DEX[n]!.n).join(", ")}` : `${fresh.length} new`);
    if (fresh.length <= 3) setPicked(fresh[0]);
  }, [tell]);

  const looking = useRef(false);
  const look = useCallback(async () => {
    if (looking.current) return;
    looking.current = true;
    try {
      const next = await refresh(latest.current);
      if (next) keep(next);
    } finally {
      looking.current = false;
    }
  }, [keep]);

  useEffect(() => {
    void host.load().then((text) => {
      const l = parse(text);
      latest.current = l;
      setLib(l);
      setReady(true);
      void look();
    });
    const focus = () => void look();
    window.addEventListener("focus", focus);
    host.onUpdate(setUpdate);
    return () => window.removeEventListener("focus", focus);
  }, [look]);

  const moving = useMoving(ready, !!lib.askedMoving, useCallback(() => { if (!latest.current.askedMoving) keep({ ...latest.current, askedMoving: true }, true); }, [keep]));

  const sources = useMemo(() => lib.entries.map(sourceOf), [lib]);
  const owned = useMemo(() => {
    const out = new Map<number, Owned[]>();
    for (const s of sources) for (const h of s.held) {
      const list = out.get(h.n);
      if (list) list.push({ ...h, source: s });
      else out.set(h.n, [{ ...h, source: s }]);
    }
    return out;
  }, [sources]);
  const count = useCallback((n: number) => {
    const l = owned.get(n) ?? [];
    return shinies ? l.filter((h) => h.shiny).length : l.length;
  }, [owned, shinies]);
  const pals = useMemo(() => lib.pals.flatMap((p) => { const c = fromCode(p.code); return c ? [{ name: p.name, ...c }] : []; }), [lib.pals]);
  const tally = useMemo(() => REGIONS.map((r) => { let n = 0; for (let i = r.a; i <= r.b; i++) if (count(i)) n++; return n; }), [count]);
  const total = tally.reduce((a, b) => a + b, 0);
  const order = useMemo(() => (missing ? everyone.filter((n) => !count(n)) : everyone), [missing, count]);

  const d = DEX[picked]!;
  const have = count(picked) > 0;
  const here = useMemo(() => {
    const l = owned.get(picked) ?? [];
    return (shinies ? l.filter((h) => h.shiny) : l).slice().sort((a, b) => Number(!!b.shiny) - Number(!!a.shiny) || b.lv - a.lv);
  }, [owned, picked, shinies]);
  const spots = useMemo(() => {
    const out = new Map<string, { key: string; game: string; box: string; form?: string; nick?: string; shiny?: boolean; lv: number[] }>();
    for (const h of here) {
      const key = [h.source.id, h.box, h.form, h.nick, h.shiny].join("|");
      const g = out.get(key);
      if (g) g.lv.push(h.lv);
      else out.set(key, { key, game: h.source.game, box: h.box, form: h.form, nick: h.nick, shiny: h.shiny, lv: [h.lv] });
    }
    return [...out.values()];
  }, [here]);
  const asShiny = shinies || (have && here.every((h) => h.shiny));
  const ways = useMemo(() => (have || !sources.length ? [] : waysTo(picked, [...owned.values()].flat(), sources, shinies ? [] : pals)), [have, picked, owned, sources, pals, shinies]);

  const side = useRef<HTMLElement>(null);
  const [long, setLong] = useState(false);
  useEffect(() => {
    const e = side.current!;
    const see = () => setLong(e.scrollHeight > e.clientHeight + 1);
    see();
    const ro = new ResizeObserver(see);
    ro.observe(e);
    return () => ro.disconnect();
  }, [spots, ways]);

  const sky = useRef<HTMLCanvasElement>(null);
  const air = useRef<ReturnType<typeof ribbon>>(null);
  const [life, setLife] = useState(0);
  useEffect(() => {
    const c = sky.current!;
    try {
      air.current = ribbon(c, { dust: 1100, lift: 0.15, still: isStill() });
    } catch {
      air.current = null;
    }
    const lost = (e: Event) => { e.preventDefault(); air.current?.stop(); air.current = null; };
    const back = () => setLife((n) => n + 1);
    c.addEventListener("webglcontextlost", lost);
    c.addEventListener("webglcontextrestored", back);
    return () => {
      air.current?.stop();
      c.removeEventListener("webglcontextlost", lost);
      c.removeEventListener("webglcontextrestored", back);
    };
  }, [life]);
  useEffect(() => air.current?.tint(SKY[d.t[0]]), [d, life]);
  useEffect(() => air.current?.setStill(still), [still, life]);

  const box = useRef<HTMLDivElement>(null), ruler = useRef<HTMLDivElement>(null);
  const strip = useRef<ReturnType<typeof makeStrip>>(null);
  const tools = useRef({ look: (_: number) => ({ own: 0, shiny: false }), pick: setPicked });
  tools.current = { look: (n) => { const own = count(n); return { own, shiny: own > 0 && (shinies || (owned.get(n) ?? []).some((h) => h.shiny)) }; }, pick: setPicked };
  useEffect(() => {
    strip.current = makeStrip(box.current!, ruler.current!, { look: (n) => tools.current.look(n), pick: (n) => tools.current.pick(n), region: setRegion, still: isStill });
    return () => strip.current?.stop();
  }, []);
  useEffect(() => strip.current?.set(order), [order, owned, shinies]);
  useEffect(() => strip.current?.pick(picked), [picked, order]);

  const add = async (make: () => Promise<Entry[]>) => {
    setBusy(true);
    try {
      const got = await make();
      if (got.length) {
        keep({ ...latest.current, entries: got.reduce(put, latest.current.entries) });
        setOpen((o) => (o === "add" ? "games" : o));
      }
    } catch (e) {
      tell(say(e), true);
    } finally {
      setBusy(false);
    }
  };
  const addFiles = () => add(async () => {
    const out: Entry[] = [], bad: string[] = [];
    for (const f of await host.openSaves()) {
      try { out.push(await fromFile(f)); } catch (e) { bad.push(`${f.name}: ${say(e)}`); }
    }
    if (bad.length) tell(bad.join("\n"), true);
    return out;
  });
  const again = async (e: Entry) => {
    if (e.kind === "link") await add(async () => [await fromLink(e.target!)]);
    else await look();
  };
  const drop = (e: Entry) => keep({ ...latest.current, entries: latest.current.entries.filter((x) => x.key !== e.key), ...(e.kind === "arca" ? { noArca: true } : {}) }, true);

  const search = (text: string, next = false) => {
    const n = find(text, next ? picked : 0);
    if (n === null) return;
    if (missing && count(n)) setMissing(false);
    setPicked(n);
  };

  return (
    <div className="sm-app" onWheel={(e) => { if (!open && !moving.box && !(e.target as HTMLElement).closest(".sm-strip, .sm-side")) strip.current?.wheel(e.nativeEvent); }}>
      <canvas ref={sky} className="sm-sky" aria-hidden />
      <div className="sm-dim" aria-hidden />

      <nav className="sm-top" aria-label="Regions">
        {REGIONS.map((r, i) => (
          <button key={r.name} className={i === region ? "on" : ""} aria-current={i === region || undefined}
            onClick={() => setPicked(order.find((n) => n >= r.a && n <= r.b) ?? picked)}>
            <b>{r.name}</b><span>{tally[i]} / {r.b - r.a + 1}</span>
          </button>
        ))}
      </nav>

      <header className="sm-corner">
        <p className="sm-total"><b>{total}</b> / {LAST}</p>
        <div className="sm-tools">
          <label className="sm-search"><Icon name="search" size={14} />
            <input type="search" placeholder="Search" aria-label="Search by name or number" onChange={(e) => search(e.target.value)} onBlur={(e) => { e.target.value = ""; }}
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); search(e.currentTarget.value, true); } if (e.key === "ArrowDown") { e.preventDefault(); strip.current?.focus(); } }} />
          </label>
          <button className={shinies ? "on" : ""} aria-pressed={shinies} title="Shinies" aria-label="Only count shinies" onClick={() => setShinies(!shinies)}><Icon name="sparkle" size={17} /></button>
          <button className={missing ? "on" : ""} aria-pressed={missing} title="Missing" aria-label="Only show missing" onClick={() => setMissing(!missing)}><Ghost /></button>
          {moving.missing && (
            <button className={moving.part === null ? "" : "sm-part"} title="Animated sprites" onClick={moving.show}
              aria-label={moving.part === null ? "Download animated sprites" : `Animated sprites, ${Math.floor(moving.part * 100)}% downloaded`}>
              {moving.part === null ? <Down /> : `${Math.floor(moving.part * 100)}%`}
            </button>
          )}
          <button title="Games" aria-label="Games" onClick={() => setOpen("games")}><Cart /></button>
          <button title="Friends" aria-label="Friends" onClick={() => setOpen("friends")}><Icon name="user" size={17} /></button>
          <button title="Accessibility" aria-label="Accessibility" onClick={() => setOpen("access")}><Person /></button>
        </div>
      </header>

      <main>
      <div className="sm-stage">
        <section className="sm-who" aria-live="polite">
          <p>{num(picked)}</p>
          <h1>{d.n}{have && asShiny && <i aria-label="shiny">✦</i>}</h1>
          <div className="sm-types">{d.t.map((t) => <b key={t} style={{ "--t": TYPE[t] } as React.CSSProperties}>{t}</b>)}</div>
        </section>
        <Reel n={picked} shiny={asShiny} have={have} />
        <section className="sm-side" ref={side} tabIndex={long ? 0 : undefined} aria-label={have ? "Where you have it" : "How to get it"}>
          {!sources.length && ready ? (
            <div className="sm-start">
              <button className="btn primary lg" onClick={() => setOpen("add")}><Icon name="plus" size={16} /> Add your saves</button>
            </div>
          ) : have ? (
            <ul>{spots.map((g) => (
              <li key={g.key}>
                <b>{g.game}{g.shiny && !shinies && <i aria-label="shiny"> ✦</i>}</b>
                <span>{[g.box, g.form, levelsOf(g.lv), g.nick && `“${g.nick}”`].filter(Boolean).join(" · ")}</span>
              </li>
            ))}</ul>
          ) : (
            <ul>
              {shinies && (owned.get(picked)?.length ?? 0) > 0 && <li><b>No shiny yet</b><span>You have {plural(owned.get(picked)!.length, "normal one")}</span></li>}
              {!(shinies && owned.get(picked)?.length) && ways.map((w, i) => <li key={i} className={`way ${w.kind}`}><b>{w.title}</b><span>{w.detail}</span></li>)}
            </ul>
          )}
        </section>
      </div>
      <div className="sm-strip" ref={box} role="listbox" aria-label={missing ? "Missing Pokémon" : "All Pokémon"} aria-orientation="horizontal" />
      {missing && !order.length && <p className="sm-done">Nothing's missing</p>}
      <div className="sm-ruler" ref={ruler} aria-hidden />
      </main>

      {open === "games" && (
        <Dialog title="Games" onClose={() => setOpen(null)} wide>
          <div className="sheet-body">
            <ul className="sm-list">
              {lib.entries.map((e) => (
                <li key={e.key}>
                  <div><b>{e.read.game}</b><span>{[e.read.trainer, plural(new Set(e.read.held.map((h) => h.n)).size, "species", "species"), `${e.read.held.length} Pokémon`].filter(Boolean).join(" · ")}</span>
                    <small className={e.gone ? "bad" : ""}>{e.gone ? "Can't find the file anymore" : `${e.kind === "link" ? `${e.name}, ` : ""}${new Date(e.seen).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}`}</small></div>
                  {(e.kind === "link" || e.path || e.kind === "arca") && <button className="btn sm" disabled={busy} onClick={() => void again(e)}>Refresh</button>}
                  <button className="btn ghost icon sm" aria-label={`Remove ${e.read.game}`} onClick={() => drop(e)}><Icon name="x" size={14} /></button>
                </li>
              ))}
            </ul>
            {!lib.entries.length && <p className="sm-none">No games yet</p>}
          </div>
          <footer>
            <button className="btn primary" onClick={() => setOpen("add")}><Icon name="plus" size={15} /> Add a game</button>
            {lib.noArca && host.desktop && <button className="btn" onClick={() => { const { noArca, ...rest } = latest.current; void noArca; keep(rest, true); void look(); }}>Use my Arca bank</button>}
          </footer>
        </Dialog>
      )}
      {open === "add" && (
        <Dialog title="Add a game" onClose={() => setOpen(lib.entries.length ? "games" : null)} wide>
          <div className="sheet-body sm-add">
            <button className="btn primary" disabled={busy} onClick={() => void addFiles()}><Icon name="folder" size={15} /> Pick save files…</button>
            <ConsoleSaves onOpen={(t) => void add(async () => [await fromLink(t)])} />
            <EmuSaves onOpen={(p) => void add(async () => { const f = await host.fresh(p, ""); return f ? [await fromFile(f)] : []; })} />
          </div>
        </Dialog>
      )}
      {open === "friends" && <Friends lib={lib} mine={() => toCode((n) => owned.get(n)?.length ?? 0)} want={(has) => everyone.filter((n) => has.has(n) && !owned.has(n)).length} keep={(pals) => keep({ ...latest.current, pals }, true)} tell={tell} onClose={() => setOpen(null)} />}
      {moving.box}
      {open === "access" && <AccessDialog onClose={() => setOpen(null)} />}
      {update && (
        <div className="sm-update" role="status">
          <span>{update.version} is {update.mac ? "out" : "ready"}</span>
          {update.mac ? <a className="btn sm" href="https://github.com/graypfroot/eff1gy-samle/releases/latest" target="_blank" rel="noreferrer">Get it</a> : <button className="btn sm primary" onClick={() => void host.installUpdate()}>Restart</button>}
          <button className="btn ghost icon sm" aria-label="Later" onClick={() => setUpdate(null)}><Icon name="x" size={13} /></button>
        </div>
      )}
      <Toasts list={toast ? [toast] : []} onDrop={() => setToast(null)} />
    </div>
  );
}

interface FriendsProps {
  lib: Library;
  mine: () => string;
  want: (has: Set<number>) => number;
  keep: (pals: Library["pals"]) => void;
  tell: (text: string, err?: boolean) => void;
  onClose: () => void;
}

function Friends({ lib, mine, want, keep, tell, onClose }: FriendsProps) {
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const good = fromCode(code);
  const add = () => {
    const who = name.trim().slice(0, 24);
    if (!good || !who) return;
    keep([...lib.pals.filter((p) => p.name !== who), { name: who, code: code.trim() }]);
    setName("");
    setCode("");
  };
  return (
    <Dialog title="Friends" onClose={onClose} wide>
      <div className="sheet-body">
        <ul className="sm-list">
          {lib.pals.map((p) => {
            const c = fromCode(p.code)!;
            return (
              <li key={p.name}>
                <div><b>{p.name}</b><span>{plural(c.has.size, "species", "species")} · {want(c.has)} you're missing</span></div>
                <button className="btn ghost icon sm" aria-label={`Remove ${p.name}`} onClick={() => keep(lib.pals.filter((x) => x !== p))}><Icon name="x" size={14} /></button>
              </li>
            );
          })}
        </ul>
        <form className="sm-pal" onSubmit={(e) => { e.preventDefault(); add(); }}>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Name" aria-label="Friend's name" maxLength={24} />
          <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="Paste their list" aria-label="Friend's list" aria-invalid={!!code && !good} spellCheck={false} />
          <button className="btn" disabled={!good || !name.trim()}>Add</button>
        </form>
        {code && !good && <p className="sm-bad" role="alert">That isn't a Samle list</p>}
      </div>
      <footer>
        <button className="btn primary" onClick={() => void navigator.clipboard.writeText(mine()).then(() => tell("Copied your list"), () => tell("Couldn't copy it", true))}><Icon name="copy" size={15} /> Copy my list</button>
      </footer>
    </Dialog>
  );
}

const svg = (d: React.ReactNode) => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{d}</svg>;
const Down = () => svg(<path d="M12 4v11M7.5 11l4.5 4.5 4.5-4.5M5 19.5h14" />);
const Cart = () => svg(<><path d="M5 3.5h14v15l-2 2H7l-2-2z" /><path d="M8.5 7.5h7v5.5h-7zM9.5 17h5" /></>);
const Ghost = () => svg(<><path d="M5 20V11a7 7 0 0114 0v9l-2.3-1.8L14.3 20 12 18.2 9.7 20l-2.4-1.8z" /><path d="M9.5 11v.1M14.5 11v.1" /></>);
const Person = () => svg(<><circle cx="12" cy="4.6" r="1.6" /><path d="M5 8.5l7 1.5 7-1.5M12 10v4.5M8.5 20.5l3.5-6 3.5 6" /></>);
