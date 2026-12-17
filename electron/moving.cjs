const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");

const REPO = "https://github.com/graypfroot/eff1gy-samle-animations/releases/download";
const TRIES = 6;

function parse(url) {
  const m = /^samle:\/\/moving\/([ns])\/(\d{1,4})\.webm$/.exec(String(url));
  return m && +m[2] >= 1 && +m[2] <= 1025 ? { kind: m[1], n: +m[2] } : null;
}

const sumOf = (data) => crypto.createHash("sha256").update(data).digest("hex").slice(0, 32);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// it's all one big file on github, the list says where everyone starts
function makeMoving({ dir, list, get, local, pause = wait }) {
  let at = 0;
  const all = ["n", "s"].flatMap((kind) => list.files[kind].map(([size, sum], i) => {
    const f = { kind, n: i + 1, size, sum, at };
    at += size;
    return f;
  }));
  const spot = (f) => path.join(dir, f.kind, `${f.n}.webm`);
  const has = (f) => {
    try {
      return fs.statSync(spot(f)).size === f.size;
    } catch {
      return false;
    }
  };
  let running = null;

  async function stream(signal, step) {
    const need = all.filter((f) => !has(f));
    if (!need.length) return true;
    let last = need[0];
    for (const f of need) {
      if (f !== need[0] && f.at !== last.at + last.size) break;
      last = f;
    }
    const run = need.slice(0, need.indexOf(last) + 1);
    const end = last.at + last.size;
    const res = await get(`${REPO}/${list.from}/animations.pak`, { headers: { range: `bytes=${run[0].at}-${end - 1}` }, signal });
    if (!res.ok) throw new Error(`GitHub said ${res.status}`);
    let skip = res.status === 206 ? 0 : run[0].at;
    let held = [], size = 0, i = 0;
    const reader = res.body.getReader();
    while (i < run.length) {
      const { done, value } = await reader.read();
      if (done) throw new Error("The download got cut off");
      let chunk = Buffer.from(value.buffer, value.byteOffset, value.byteLength);
      if (skip) {
        const n = Math.min(skip, chunk.length);
        skip -= n;
        chunk = chunk.subarray(n);
      }
      if (!chunk.length) continue;
      held.push(chunk);
      size += chunk.length;
      if (size < run[i].size) continue;
      let data = Buffer.concat(held);
      while (i < run.length && data.length >= run[i].size) {
        const f = run[i++], mine = data.subarray(0, f.size);
        if (sumOf(mine) !== f.sum) throw new Error("The download came out wrong");
        fs.mkdirSync(path.dirname(spot(f)), { recursive: true });
        fs.writeFileSync(`${spot(f)}.tmp`, mine);
        fs.renameSync(`${spot(f)}.tmp`, spot(f));
        data = data.subarray(f.size);
        step(f.size);
      }
      held = data.length ? [Buffer.from(data)] : [];
      size = data.length;
    }
    await reader.cancel().catch(() => {});
    return run.length === need.length;
  }

  return {
    read({ kind, n }) {
      for (const d of [local, dir]) {
        const file = d && path.join(d, kind, `${n}.webm`);
        if (file && fs.existsSync(file)) return fs.readFileSync(file);
      }
      return null;
    },
    state() {
      return { bytes: list.bytes, have: local && fs.existsSync(local) ? list.bytes : all.reduce((sum, f) => sum + (has(f) ? f.size : 0), 0), busy: !!running };
    },
    async download(onStep) {
      if (running) throw new Error("It's already downloading");
      const stop = (running = new AbortController());
      try {
        let have = this.state().have;
        fs.mkdirSync(dir, { recursive: true });
        const { bavail, bsize } = fs.statfsSync(dir);
        if (bavail * bsize < list.bytes - have + 100e6) throw new Error("There isn't enough space for it");
        for (let bad = 0; ; ) {
          const before = have;
          try {
            if (await stream(stop.signal, (n) => onStep((have += n), list.bytes))) return true;
            bad = 0;
          } catch (e) {
            if (stop.signal.aborted) return false;
            bad = have > before ? 1 : bad + 1;
            if (bad >= TRIES) throw e;
            await pause(Math.min(20000, 1000 * 2 ** bad));
            if (stop.signal.aborted) return false;
          }
        }
      } finally {
        running = null;
      }
    },
    stop() {
      running?.abort();
    },
  };
}

function answer(data, range) {
  const head = { "content-type": "video/webm", "accept-ranges": "bytes", "cache-control": "no-store" };
  const m = /^bytes=(\d+)-(\d*)$/.exec(range ?? "");
  if (!m) return new Response(data, { headers: { ...head, "content-length": String(data.length) } });
  const a = +m[1], b = Math.min(m[2] ? +m[2] : data.length - 1, data.length - 1);
  if (a > b) return new Response(null, { status: 416, headers: { "content-range": `bytes */${data.length}` } });
  return new Response(data.subarray(a, b + 1), { status: 206, headers: { ...head, "content-length": String(b - a + 1), "content-range": `bytes ${a}-${b}/${data.length}` } });
}

module.exports = { parse, makeMoving, answer };
