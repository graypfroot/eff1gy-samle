import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const { parse, makeMoving, answer } = createRequire(import.meta.url)("../electron/moving.cjs");
const dir = () => mkdtempSync(join(tmpdir(), "samle-"));
const sum = (b: Buffer) => createHash("sha256").update(b).digest("hex").slice(0, 32);
const some = Array.from({ length: 40 }, (_, i) => Buffer.alloc(500 + i * 37, i + 1));
const pack = Buffer.concat(some);
const list = { from: "v1", bytes: pack.length, files: { n: some.slice(0, 25).map((b) => [b.length, sum(b)]), s: some.slice(25).map((b) => [b.length, sum(b)]) } };
const all = some.map((b, i) => ({ b, kind: i < 25 ? "n" : "s", n: i < 25 ? i + 1 : i - 24 }));

interface Plan { cut?: number; ranges?: boolean; status?: number; spoil?: boolean }
function github(plans: Plan[] = []) {
  const asked: string[] = [];
  const get = async (url: string, init: { headers: { range: string }; signal: AbortSignal }) => {
    expect(url).toBe("https://github.com/graypfroot/eff1gy-samle-animations/releases/download/v1/animations.pak");
    asked.push(init.headers.range);
    const p = plans.shift() ?? {};
    if (p.status) return new Response("no", { status: p.status });
    const [, a, b] = /bytes=(\d+)-(\d+)/.exec(init.headers.range)!;
    let body = p.ranges === false ? pack : pack.subarray(+a, +b + 1);
    if (p.spoil && +a <= 700) { body = Buffer.from(body); body[700 - +a] ^= 1; }
    if (p.cut) body = body.subarray(0, p.cut);
    const parts: Uint8Array[] = [];
    for (let i = 0; i < body.length; i += 333) parts.push(new Uint8Array(body.subarray(i, i + 333)));
    return new Response(new ReadableStream({ pull(c) { const x = parts.shift(); if (init.signal.aborted) c.error(new Error("aborted")); else if (x) c.enqueue(x); else c.close(); } }), { status: p.ranges === false ? 200 : 206 });
  };
  return { get, asked };
}
const make = (d: string, get: unknown) => makeMoving({ dir: d, list, get, pause: async () => {} });
const complete = (d: string) => all.every(({ b, kind, n }) => existsSync(join(d, kind, `${n}.webm`)) && readFileSync(join(d, kind, `${n}.webm`)).equals(b));

describe("animations", () => {
  it("only knows its own addresses", () => {
    expect(parse("samle://moving/n/6.webm")).toEqual({ kind: "n", n: 6 });
    for (const bad of ["samle://moving/n/0.webm", "samle://moving/n/1026.webm", "samle://moving/x/6.webm", "samle://moving/n/../../library.json", "samle://moving/n/6.webm?x", "https://moving/n/6.webm", "", null]) expect(parse(bad)).toBeNull();
  });
  it("gets everyone in one go", async () => {
    const d = dir(), g = github(), m = make(d, g.get);
    expect(m.state()).toMatchObject({ have: 0, busy: false });
    let last = 0;
    expect(await m.download((have: number) => { expect(have).toBeGreaterThan(last); last = have; })).toBe(true);
    expect(last).toBe(pack.length);
    expect(complete(d)).toBe(true);
    expect(g.asked).toHaveLength(1);
    expect(m.state().have).toBe(pack.length);
  });
  it("goes on from where it got cut off", async () => {
    const d = dir(), g = github([{ cut: 9000 }, { status: 503 }, { cut: 4000 }]);
    expect(await make(d, g.get).download(() => {})).toBe(true);
    expect(complete(d)).toBe(true);
    const starts = g.asked.map((r) => +/(\d+)-/.exec(r)![1]);
    expect(starts[0]).toBe(0);
    expect(starts[1]).toBeGreaterThan(8000);
    expect(starts[2]).toBe(starts[1]);
    expect(starts[3]).toBeGreaterThan(starts[2]);
  });
  it("only gets the ones that went missing", async () => {
    const d = dir();
    await make(d, github().get).download(() => {});
    writeFileSync(join(d, "n", "3.webm"), "cut off");
    writeFileSync(join(d, "s", "2.webm"), "");
    const g = github();
    expect(await make(d, g.get).download(() => {})).toBe(true);
    expect(complete(d)).toBe(true);
    expect(g.asked).toHaveLength(2);
  });
  it("manages when the server sends all of it anyway", async () => {
    const d = dir();
    expect(await make(d, github([{ cut: 5000 }, { ranges: false }]).get).download(() => {})).toBe(true);
    expect(complete(d)).toBe(true);
  });
  it("never keeps one that came out wrong", async () => {
    const d = dir();
    await expect(make(d, github(Array.from({ length: 9 }, () => ({ spoil: true }))).get).download(() => {})).rejects.toThrow("wrong");
    expect(existsSync(join(d, "n", "2.webm"))).toBe(false);
  });
  it("gives up after a while instead of trying forever", async () => {
    const g = github(Array.from({ length: 50 }, () => ({ status: 404 })));
    const m = make(dir(), g.get);
    await expect(m.download(() => {})).rejects.toThrow("404");
    expect(g.asked).toHaveLength(6);
    expect(m.state().busy).toBe(false);
  });
  it("stops when told and keeps what it has", async () => {
    const d = dir(), m = make(d, github().get);
    expect(await m.download((have: number) => { if (have > 5000) m.stop(); })).toBe(false);
    const { have } = m.state();
    expect(have).toBeGreaterThan(5000);
    expect(have).toBeLessThan(pack.length);
    expect(await m.download(() => {})).toBe(true);
    expect(complete(d)).toBe(true);
  });
  it("hands over the piece the player wants", async () => {
    const r = answer(some[9], "bytes=4-9");
    expect(answer(some[9], null).status).toBe(200);
    expect(r.status).toBe(206);
    expect(r.headers.get("content-range")).toBe(`bytes 4-9/${some[9].length}`);
    expect((await r.arrayBuffer()).byteLength).toBe(6);
    expect(answer(some[9], "bytes=999999-").status).toBe(416);
  });
});
