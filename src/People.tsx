import { useState } from "react";
import { Dialog } from "../eff1gy/src/components/Dialog";
import { Icon } from "../eff1gy/src/components/Icon";
import TRAINERS from "./data/trainers.json";
import { GAMES } from "./dex";
import { STATUS, cleanCode, cleanKey, readDex, type Mine, type Profile, type View } from "./friends";

const TOTAL = TRAINERS.length;
export const face = (pic: number) => `trainers/${pic >= 0 && pic < TOTAL ? pic : 0}.png`;
const pretty = (code: string) => `${code.slice(0, 4)} ${code.slice(4)}`;
const SHOWN = [...GAMES].sort((a, b) => a.gen - b.gen).map((g) => g.id);
const gameName = (id: string) => GAMES.find((g) => g.id === id)?.label ?? id;

export function Avatar({ pic, size = 44 }: { pic: number; size?: number }) {
  return <img className="sm-face" src={face(pic)} alt="" width={size} height={size} draggable={false} />;
}

interface Props {
  view: View | null;
  hasKey: boolean;
  busy: boolean;
  mineHave: Set<number>;
  playing: string[];
  act: (what: () => Promise<unknown>, done?: string) => Promise<boolean>;
  api: {
    save(m: Mine): Promise<unknown>;
    ask(code: string): Promise<unknown>;
    answer(code: string, yes: boolean): Promise<unknown>;
    drop(code: string): Promise<unknown>;
    block(code: string): Promise<unknown>;
    forget(): Promise<unknown>;
    useKey(key: string): Promise<unknown>;
    key: string | null;
  };
  compare: (p: Profile) => void;
  onClose: () => void;
}

export function Friends({ view, hasKey, busy, mineHave, playing, act, api, compare, onClose }: Props) {
  const [editing, setEditing] = useState(false);
  const [code, setCode] = useState("");
  const [moving, setMoving] = useState(false);
  const [typedKey, setTypedKey] = useState("");
  const [leaving, setLeaving] = useState(false);

  if (!view || editing) {
    return (
      <Dialog title={view ? "Your profile" : "Make your profile"} onClose={() => (view ? setEditing(false) : onClose())} wide>
        <Editor start={view?.me ?? { name: "", pic: 0, status: [], games: playing.slice(0, 8) }} busy={busy}
          onSave={(m) => void act(() => api.save(m), view ? "Saved" : undefined).then((ok) => ok && setEditing(false))} />
        {!view && (
          <footer className="sm-key">
            {moving ? (
              <form onSubmit={(e) => { e.preventDefault(); const k = cleanKey(typedKey); if (k) void act(() => api.useKey(k), "Welcome back"); }}>
                <input value={typedKey} onChange={(e) => setTypedKey(e.target.value)} placeholder="XXXX-XXXX-XXXX-XXXX-XXXX-XXXX" aria-label="Profile key" spellCheck={false} />
                <button className="btn" disabled={!cleanKey(typedKey) || busy}>Use it</button>
              </form>
            ) : <button className="btn ghost" onClick={() => setMoving(true)}>I have a profile on another PC</button>}
          </footer>
        )}
        {view === null && hasKey && <p className="sm-none">Couldn't reach the server, your friends show up once it's back.</p>}
      </Dialog>
    );
  }

  const ask = () => {
    const c = cleanCode(code);
    if (c.length === 8) void act(() => api.ask(c), "Sent").then((ok) => ok && setCode(""));
  };
  const theirs = (p: Profile) => {
    const d = readDex(p.dex);
    let extra = 0;
    for (const n of d.has) if (!mineHave.has(n)) extra++;
    return { count: d.has.size, extra };
  };

  return (
    <Dialog title="Friends" onClose={onClose} wide>
      <div className="sheet-body sm-friends">
        <section className="sm-me">
          <Avatar pic={view.me.pic} size={64} />
          <div>
            <b>{view.me.name}</b>
            <span className="sm-status">{view.me.status.map((s) => STATUS[s]).join(" · ")}</span>
            <span className="sm-code">Your code <strong>{pretty(view.me.code)}</strong>
              <button className="btn ghost icon sm" aria-label="Copy your code" onClick={() => void navigator.clipboard.writeText(view.me.code).then(() => act(async () => {}, "Copied"))}><Icon name="copy" size={14} /></button>
            </span>
          </div>
          <button className="btn sm" onClick={() => setEditing(true)}>Edit</button>
        </section>

        <form className="sm-ask" onSubmit={(e) => { e.preventDefault(); ask(); }}>
          <input value={code} onChange={(e) => setCode(cleanCode(e.target.value))} placeholder="Their 8 character code" aria-label="Friend's code" spellCheck={false} maxLength={9} />
          <button className="btn primary" disabled={cleanCode(code).length !== 8 || busy}><Icon name="plus" size={15} /> Add a friend</button>
        </form>

        {view.waiting.length > 0 && (
          <section>
            <h3>Want to be friends</h3>
            <ul className="sm-people">
              {view.waiting.map((p) => (
                <li key={p.code}>
                  <Avatar pic={p.pic} />
                  <div><b>{p.name}</b><span>{pretty(p.code)}</span></div>
                  <button className="btn sm primary" disabled={busy} onClick={() => void act(() => api.answer(p.code, true), `You and ${p.name} are friends`)}>Accept</button>
                  <button className="btn sm" disabled={busy} onClick={() => void act(() => api.answer(p.code, false))}>Ignore</button>
                  <button className="btn ghost sm" disabled={busy} onClick={() => void act(() => api.block(p.code), "Blocked")}>Block</button>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section>
          <h3>Friends</h3>
          {!view.friends.length && <p className="sm-none">Nobody yet. Send someone your code, or type theirs above.</p>}
          <ul className="sm-people">
            {view.friends.map((p) => {
              const t = theirs(p);
              return (
                <li key={p.code}>
                  <Avatar pic={p.pic} />
                  <div>
                    <b>{p.name}</b>
                    <span>{[`${t.count} Pokémon`, t.extra ? `${t.extra} you don't have` : "", ...p.status.map((s) => STATUS[s])].filter(Boolean).join(" · ")}</span>
                    {p.games.length > 0 && <small>Playing {p.games.map(gameName).join(", ")}</small>}
                  </div>
                  <button className="btn sm primary" onClick={() => compare(p)}>Compare</button>
                  <button className="btn ghost icon sm" aria-label={`Remove ${p.name}`} title="Remove" disabled={busy} onClick={() => void act(() => api.drop(p.code))}><Icon name="x" size={14} /></button>
                </li>
              );
            })}
          </ul>
        </section>

        {view.asking.length > 0 && <p className="sm-none">Waiting on {view.asking.map(pretty).join(", ")}</p>}
      </div>
      <footer className="sm-key">
        <button className="btn ghost" onClick={() => setMoving(!moving)}>Use this profile on another PC</button>
        <button className="btn ghost danger" onClick={() => setLeaving(true)}>Delete my profile</button>
      </footer>
      {moving && api.key && (
        <div className="sheet-body sm-keyshow">
          <p>Type this key into Samle on the other PC. Anyone with it can use your profile, so don't post it.</p>
          <code>{api.key}</code>
          <button className="btn sm" onClick={() => void navigator.clipboard.writeText(api.key!).then(() => act(async () => {}, "Copied"))}><Icon name="copy" size={14} /> Copy</button>
        </div>
      )}
      {leaving && (
        <div className="sheet-body sm-keyshow" role="alertdialog" aria-label="Delete your profile">
          <p>This takes your name, picture, friends and dex off the server. Your friends won't see you anymore. Your saves aren't touched.</p>
          <div className="actions">
            <button className="btn danger" disabled={busy} onClick={() => void act(() => api.forget(), "Your profile is gone").then((ok) => ok && onClose())}>Delete it</button>
            <button className="btn" onClick={() => setLeaving(false)}>Cancel</button>
          </div>
        </div>
      )}
    </Dialog>
  );
}

function Editor({ start, busy, onSave }: { start: Mine; busy: boolean; onSave: (m: Mine) => void }) {
  const [m, setM] = useState<Mine>({ name: start.name, pic: start.pic, status: [...start.status], games: [...start.games] });
  const toggle = <T,>(list: T[], v: T, most: number) => (list.includes(v) ? list.filter((x) => x !== v) : list.length < most ? [...list, v] : list);
  const ok = [...m.name.trim()].length >= 2;
  return (
    <form className="sheet-body sm-edit" onSubmit={(e) => { e.preventDefault(); if (ok) onSave({ ...m, name: m.name.trim() }); }}>
      <label className="sm-name">Name <input value={m.name} onChange={(e) => setM({ ...m, name: e.target.value })} maxLength={16} placeholder="2 to 16 letters" required /></label>
      <fieldset>
        <legend>Picture</legend>
        <div className="sm-faces" role="radiogroup" aria-label="Picture">
          {TRAINERS.map((t, i) => (
            <button type="button" key={t} role="radio" aria-checked={m.pic === i} aria-label={t.replace(/-gen\d.*$/, "").replace(/^\w/, (c) => c.toUpperCase())}
              className={m.pic === i ? "on" : ""} onClick={() => setM({ ...m, pic: i })} tabIndex={m.pic === i ? 0 : -1}
              onKeyDown={(e) => {
                const to = { ArrowRight: 1, ArrowDown: 8, ArrowLeft: -1, ArrowUp: -8 }[e.key];
                if (!to) return;
                e.preventDefault();
                const n = Math.max(0, Math.min(TOTAL - 1, i + to));
                setM({ ...m, pic: n });
                (e.currentTarget.parentElement!.children[n] as HTMLElement).focus();
              }}>
              <img src={face(i)} alt="" loading="lazy" draggable={false} />
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend>What you're up to <small>up to 3</small></legend>
        <div className="sm-chips">{STATUS.map((s, i) => <button type="button" key={s} aria-pressed={m.status.includes(i)} className={m.status.includes(i) ? "on" : ""} onClick={() => setM({ ...m, status: toggle(m.status, i, 3) })}>{s}</button>)}</div>
      </fieldset>
      <fieldset>
        <legend>Playing right now <small>up to 8</small></legend>
        <div className="sm-chips">{SHOWN.map((id) => <button type="button" key={id} aria-pressed={m.games.includes(id)} className={m.games.includes(id) ? "on" : ""} onClick={() => setM({ ...m, games: toggle(m.games, id, 8) })}>{gameName(id)}</button>)}</div>
      </fieldset>
      <footer><button className="btn primary" disabled={!ok || busy}>Save</button></footer>
    </form>
  );
}
