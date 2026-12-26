import { DEX, LAST, REGIONS, num, tiny } from "./dex";

export interface Look { own: number; shiny: boolean; them?: boolean }
interface Opts { look: (n: number) => Look; pick: (n: number) => void; region: (i: number) => void; still: () => boolean }

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls: string) => {
  const e = document.createElement(tag);
  e.className = cls;
  return e;
};

export function makeStrip(box: HTMLElement, ruler: HTMLElement, opts: Opts) {
  const shine = () => {
    const m = /#([0-9a-f]{6})/i.exec(getComputedStyle(ruler).getPropertyValue("--accent"));
    const n = m ? parseInt(m[1], 16) : 0xffffff;
    return `rgb(${[16, 8, 0].map((s) => Math.round(((n >> s) & 255) * 0.4 + 153)).join(",")})`;
  };
  const lane = el("div", "sm-lane");
  const ticks = el("canvas", ""), view = el("div", "sm-view");
  box.append(lane);
  ruler.append(ticks, view);
  let order: number[] = [];
  let spots = new Map<number, { col: number; row: number }>();
  let starts: { region: number; col: number }[] = [];
  let rows = 4, cell = 66, wide = 0, x = 0, goal = 0, raf = 0, picked = 1;
  const cells = new Map<number, HTMLButtonElement>();

  const lay = () => {
    const h = window.innerHeight;
    rows = h < 480 ? 2 : h < 700 ? 3 : 4;
    cell = h < 480 ? 54 : h < 700 ? 60 : 66;
    box.style.height = `${rows * cell}px`;
    spots = new Map();
    starts = [];
    let col = 0;
    REGIONS.forEach((r, region) => {
      const list = order.filter((n) => n >= r.a && n <= r.b);
      if (!list.length) return;
      starts.push({ region, col });
      list.forEach((n, i) => spots.set(n, { col: col + Math.floor(i / rows), row: i % rows }));
      col += Math.ceil(list.length / rows) + 1;
    });
    wide = Math.max(1, col * cell);
    cells.forEach((c) => c.remove());
    cells.clear();
  };
  const limit = (v: number) => {
    const least = box.clientWidth - wide + cell - 30;
    return least > 30 ? 30 : Math.max(least, Math.min(30, v));
  };
  const dress = (c: HTMLButtonElement, n: number) => {
    const { own, shiny, them } = opts.look(n);
    const on = n === picked;
    c.className = `sm-mon${own ? " own" : ""}${shiny ? " foil" : ""}${them ? " them" : ""}${on ? " on" : ""}`;
    c.tabIndex = on ? 0 : -1;
    c.setAttribute("aria-selected", String(on));
    c.setAttribute("aria-label", `${DEX[n]!.n}, ${own ? (own > 1 ? `have ${own}` : "have it") : "missing"}${shiny ? ", shiny" : ""}${them ? ", your friend has it" : ""}`);
    const img = c.firstChild as HTMLImageElement;
    const src = tiny(n, shiny);
    if (img.getAttribute("src") !== src) img.src = src;
  };
  const make = (n: number) => {
    const had = cells.get(n), s = spots.get(n);
    if (had || !s) return had;
    const c = el("button", "");
    c.setAttribute("role", "option");
    c.style.cssText = `left:${s.col * cell}px;top:${s.row * cell}px;width:${cell}px;height:${cell}px`;
    c.title = DEX[n]!.n;
    const img = el("img", "");
    img.alt = "";
    img.draggable = false;
    c.append(img);
    c.onclick = () => opts.pick(n);
    dress(c, n);
    cells.set(n, c);
    lane.append(c);
    return c;
  };
  const draw = () => {
    const a = Math.floor(-x / cell) - 2, b = a + Math.ceil(box.clientWidth / cell) + 4;
    for (const [n, c] of cells) {
      const s = spots.get(n);
      if (s && s.col >= a && s.col <= b) continue;
      if (document.activeElement === c) continue;
      c.remove();
      cells.delete(n);
    }
    for (const [n, s] of spots) if (s.col >= a && s.col <= b) make(n);
    lane.style.transform = `translateX(${Math.round(x * 2) / 2}px)`;
    const mid = (box.clientWidth / 2 - x) / cell;
    const here = starts.filter((s) => s.col <= mid).at(-1) ?? starts[0];
    if (here) opts.region(here.region);
    view.style.left = `${Math.max(0, -x / wide) * 100}%`;
    view.style.width = `${Math.min(1, box.clientWidth / wide) * 100}%`;
  };
  const glide = () => {
    const d = goal - x;
    x = Math.abs(d) < 0.4 ? goal : x + d * 0.16;
    draw();
    raf = x === goal ? 0 : requestAnimationFrame(glide);
  };
  const slide = (to: number) => {
    goal = limit(to);
    if (opts.still()) { x = goal; draw(); }
    else if (!raf) raf = requestAnimationFrame(glide);
  };
  const middle = (n: number) => box.clientWidth / 2 - ((spots.get(n)?.col ?? 0) + 0.5) * cell;
  const etch = () => {
    const k = devicePixelRatio || 1;
    const w = (ticks.width = Math.round(ruler.clientWidth * k)), h = (ticks.height = Math.round(ruler.clientHeight * k));
    const g = ticks.getContext("2d")!;
    g.clearRect(0, 0, w, h);
    const cw = w / (wide / cell), ch = h / rows, lit = shine();
    for (const [n, s] of spots) {
      const { own, shiny } = opts.look(n);
      g.fillStyle = shiny ? lit : own ? "rgba(255,255,255,.92)" : "rgba(255,255,255,.2)";
      g.fillRect(s.col * cw, s.row * ch, Math.max(1, cw * 0.72), Math.max(1, ch * 0.7));
    }
  };

  const wheel = (e: WheelEvent) => slide(goal - (Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX) * 1.15);
  const drag = (e: PointerEvent) => {
    const r = ruler.getBoundingClientRect();
    slide(box.clientWidth / 2 - ((e.clientX - r.left) / r.width) * wide);
  };
  const keys = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const i = order.indexOf(picked);
    let to: number | undefined;
    if (e.key === "Home") to = order[0];
    else if (e.key === "End") to = order.at(-1);
    else if (e.key === "PageDown" || e.key === "PageUp") {
      const now = starts.findIndex((s) => s.region === REGIONS.findIndex((r) => picked <= r.b));
      const s = starts[Math.max(0, Math.min(starts.length - 1, now + (e.key === "PageDown" ? 1 : -1)))];
      if (s) to = order.find((n) => n >= REGIONS[s.region].a);
    } else {
      const step = { ArrowUp: -1, ArrowDown: 1, ArrowLeft: -rows, ArrowRight: rows }[e.key];
      if (!step) return;
      to = order[Math.max(0, Math.min(order.length - 1, i + step))];
    }
    e.preventDefault();
    if (to === undefined || to === picked) return;
    opts.pick(to);
    requestAnimationFrame(() => make(to!)?.focus({ preventScroll: true }));
  };
  const size = () => { lay(); x = goal = limit(middle(picked)); draw(); etch(); };
  const down = (e: PointerEvent) => { ruler.setPointerCapture(e.pointerId); drag(e); };
  const move = (e: PointerEvent) => { if (e.buttons) drag(e); };
  box.addEventListener("wheel", wheel, { passive: true });
  box.addEventListener("keydown", keys);
  ruler.addEventListener("pointerdown", down);
  ruler.addEventListener("pointermove", move);
  const ro = new ResizeObserver(() => requestAnimationFrame(size));
  ro.observe(box);

  return {
    wheel,
    set(list: number[]) {
      const same = list.length === order.length && list.every((n, i) => n === order[i]);
      order = list;
      if (same) { for (const [n, c] of cells) dress(c, n); etch(); } else size();
    },
    pick(n: number, jump = true) {
      const was = cells.get(picked);
      const old = picked;
      picked = n;
      if (was) dress(was, old);
      const c = cells.get(n);
      if (c) dress(c, n);
      if (jump && spots.has(n)) slide(middle(n));
    },
    focus() { make(picked)?.focus({ preventScroll: true }); },
    stop() {
      cancelAnimationFrame(raf);
      ro.disconnect();
      box.removeEventListener("wheel", wheel);
      box.removeEventListener("keydown", keys);
      ruler.removeEventListener("pointerdown", down);
      ruler.removeEventListener("pointermove", move);
      lane.remove();
      ticks.remove();
      view.remove();
    },
  };
}

export const everyone = Array.from({ length: LAST }, (_, i) => i + 1);

export function find(text: string, after = 0): number | null {
  const plain = (s: string) => s.normalize("NFD").toLowerCase().replace(/[^a-z0-9]/g, "");
  const q = plain(text);
  if (!q) return null;
  if (/^\d+$/.test(q)) return +q >= 1 && +q <= LAST ? +q : null;
  const starts = everyone.filter((n) => plain(DEX[n]!.n).startsWith(q));
  const list = starts.length ? starts : everyone.filter((n) => plain(DEX[n]!.n).includes(q));
  return list.find((n) => n > after) ?? list[0] ?? null;
}

export const title = (n: number) => `${num(n)} ${DEX[n]!.n}`;
