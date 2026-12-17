import { useCallback, useEffect, useState } from "react";
import { Modal } from "../eff1gy/src/components/Dialog";
import { host } from "./host";

const mb = (bytes: number) => `${Math.round(bytes / 1e6)} MB`;

export function useMoving(ready: boolean, asked: boolean, setAsked: () => void) {
  const [all, setAll] = useState(0);
  const [part, setPart] = useState<number | null>(null);
  const [missing, setMissing] = useState(false);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!ready || !host.moving) return;
    void host.moving.state().then((s) => {
      setAll(s.bytes);
      setMissing(s.have < s.bytes);
      if (s.have < s.bytes && !asked) setOpen(true);
    });
    return host.moving.onStep(setPart);
  }, [ready]);

  const start = useCallback(async () => {
    setAsked();
    setError("");
    setPart(0);
    try {
      if (!(await host.moving!.get())) return setPart(null);
      setPart(1);
      setDone(true);
      setOpen(true);
      setTimeout(() => void host.restart(), 1500);
    } catch (e) {
      setPart(null);
      setError(String(e instanceof Error ? e.message : e).replace(/^.*Error: /, ""));
      setOpen(true);
    }
  }, [setAsked]);

  const close = () => { setAsked(); setOpen(false); };
  const box = open && (
    <Modal label="Animated sprites" onClose={done ? undefined : close} className="dialog sm-moving">
      {done ? <h2 role="status">Done, restarting…</h2> : part !== null ? (
        <>
          <h2>Downloading animated sprites</h2>
          <progress value={part} max={1} aria-label="Downloaded" />
          <p>{mb(part * all)} of {mb(all)}</p>
          <div className="actions">
            <button className="btn primary" onClick={() => setOpen(false)}>Keep going in the background</button>
            <button className="btn" onClick={() => { void host.moving!.stop(); setOpen(false); }}>Stop</button>
          </div>
        </>
      ) : (
        <>
          <h2>Download animated sprites from repo?</h2>
          {error ? <p className="sm-bad" role="alert">{error}</p> : <p>{mb(all)}. Samle restarts when they're in.</p>}
          <div className="actions">
            <button className="btn primary" onClick={() => void start()}>{error ? "Try again" : "Download"}</button>
            <button className="btn" onClick={close}>Not now</button>
          </div>
        </>
      )}
    </Modal>
  );
  return { box, part, missing: missing && !done, show: () => setOpen(true) };
}
