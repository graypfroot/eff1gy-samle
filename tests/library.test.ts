import { mkdtempSync, readFileSync, utimesSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { LAST } from "../src/dex";

const { makeFiles, readArca: bankFile } = createRequire(import.meta.url)("../electron/files.cjs");
let lib: typeof import("../src/library");
let collect: typeof import("../src/collect");
let friends: typeof import("../src/friends");
beforeAll(async () => {
  Object.assign(globalThis, { window: globalThis, localStorage: { getItem: () => null, setItem: () => {} } });
  lib = await import("../src/library");
  collect = await import("../src/collect");
  friends = await import("../src/friends");
});

describe("friend codes and keys", () => {
  it("dexes come out the way they went in", () => {
    const d = friends.readDex(friends.packDex((n) => (n % 5 === 0 ? 3 : n % 3 === 0 ? 1 : 0), (n) => n % 7 === 0));
    for (let n = 1; n <= LAST; n++) {
      expect(d.has.has(n)).toBe(n % 5 === 0 || n % 3 === 0);
      expect(d.spare.has(n)).toBe(n % 5 === 0);
      expect(d.shiny.has(n)).toBe(n % 7 === 0);
    }
    for (const bad of [null, "", "AAAA", "!!!"]) expect(friends.readDex(bad).has.size).toBe(0);
  });
  it("keys and codes forgive typos", () => {
    const k = friends.newKey();
    expect(k).toMatch(/^([0-9A-HJKMNP-TV-Z]{4}-){5}[0-9A-HJKMNP-TV-Z]{4}$/);
    expect(friends.cleanKey(k.toLowerCase().replace(/-/g, " "))).toBe(k);
    expect(friends.cleanKey("short")).toBeNull();
    expect(friends.cleanCode("ab cd-ef gh ij")).toBe("ABCDEFGH");
  });
});

describe("library", () => {
  it("starts over instead of crashing on a broken file", () => {
    for (const t of [null, "", "{", "[]", '{"v":2}', '{"v":1,"entries":4}']) expect(lib.parse(t)).toEqual(lib.empty());
    expect(lib.parse('{"v":1,"entries":[null,{"key":"a"},{"key":"b","kind":"file","read":{"held":[]}}],"profile":{"key":"nope"}}')).toMatchObject({ entries: [{ key: "b" }] });
    expect(lib.parse('{"v":1,"entries":[],"profile":{"key":"nope"}}').profile).toBeUndefined();
  });
});

describe("arca", () => {
  const bank = (slots: unknown[]) => JSON.stringify({ app: "eff1gy-arca", v: 1, boxes: [{ name: "Mine", slots }], held: [] });
  it("reads what's in the bank and skips eggs and junk", () => {
    const r = collect.readArca(bank([null, { portable: { species: 6, level: 50, shiny: true, nickname: "Bob", defaultName: false } }, { egg: true, portable: { species: 1 } }, { portable: { species: 99999 } }, { portable: { species: "6" } }, 5]));
    expect(r.held).toEqual([{ n: 6, lv: 50, box: "Mine", shiny: true, nick: "Bob" }]);
  });
  it("won't take another file", () => {
    expect(() => collect.readArca("{}")).toThrow("Arca");
  });
  it("only hands it over when it changed", () => {
    const f = join(mkdtempSync(join(tmpdir(), "samle-")), "bank.arca");
    expect(bankFile(f, "")).toBeNull();
    writeFileSync(f, bank([]));
    const one = bankFile(f, "");
    expect(bankFile(f, one.stamp)).toBeNull();
    writeFileSync(f, bank([null]));
    utimesSync(f, new Date(), new Date(Date.now() + 5000));
    expect(bankFile(f, one.stamp).stamp).not.toBe(one.stamp);
  });
});

describe("files", () => {
  it("only opens what was picked, and still knows after a restart", () => {
    const home = mkdtempSync(join(tmpdir(), "samle-"));
    const save = join(home, "a.sav"), other = join(home, "secret.txt");
    writeFileSync(save, "one");
    writeFileSync(other, "no");
    const files = makeFiles(home);
    expect(() => files.read(save)).toThrow("picked");
    files.allow(save, true);
    const first = files.read(save);
    expect(files.fresh(save, first.stamp)).toBeNull();
    for (const f of [other, "", null, join(home, "..", "x")]) expect(() => makeFiles(home).read(f)).toThrow("picked");
    expect(makeFiles(home).read(save).name).toBe("a.sav");
  });
  it("forgets emulator saves nobody added", () => {
    const home = mkdtempSync(join(tmpdir(), "samle-"));
    const save = join(home, "a.sav");
    writeFileSync(save, "one");
    const files = makeFiles(home);
    files.allow(save, false);
    expect(files.read(save).name).toBe("a.sav");
    expect(() => makeFiles(home).read(save)).toThrow("picked");
    files.fresh(save, "");
    expect(makeFiles(home).read(save).name).toBe("a.sav");
  });
  it("never changes the save", () => {
    const home = mkdtempSync(join(tmpdir(), "samle-"));
    const save = join(home, "a.sav");
    writeFileSync(save, "exactly this");
    const files = makeFiles(home);
    files.allow(save, true);
    files.read(save);
    files.fresh(save, "x");
    expect(readFileSync(save, "utf8")).toBe("exactly this");
    expect(Object.keys(files).sort()).toEqual(["allow", "fresh", "read"]);
  });
});
