const fs = require("node:fs");
const path = require("node:path");

const MAX = 64 * 1024 * 1024;

function writeSafe(file, data) {
  const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmp, data);
  fs.renameSync(tmp, file);
}
const stampOf = (file) => {
  const s = fs.statSync(file);
  if (!s.isFile() || s.size > MAX) throw new Error("That's too large to be a save");
  return `${s.size}-${Math.round(s.mtimeMs)}`;
};

function makeFiles(home) {
  const list = path.join(home, "picked.json");
  let picked;
  try {
    picked = new Set(JSON.parse(fs.readFileSync(list, "utf8")).filter((p) => typeof p === "string"));
  } catch {
    picked = new Set();
  }
  const seen = new Set();
  const read = (file) => {
    const stamp = stampOf(file);
    return { path: file, name: path.basename(file), data: new Uint8Array(fs.readFileSync(file)), stamp };
  };
  return {
    allow(file, forGood) {
      seen.add(file);
      if (!forGood || picked.has(file)) return;
      picked.add(file);
      fs.mkdirSync(home, { recursive: true });
      writeSafe(list, JSON.stringify([...picked]));
    },
    read(file) {
      if (typeof file !== "string" || !(picked.has(file) || seen.has(file))) throw new Error("Samle can only open saves you picked");
      return read(file);
    },
    fresh(file, stamp) {
      if (typeof file !== "string" || !(picked.has(file) || seen.has(file))) throw new Error("Samle can only open saves you picked");
      if (stamp && stampOf(file) === stamp) return null;
      this.allow(file, true);
      return read(file);
    },
  };
}

function readArca(file, stamp) {
  if (!fs.existsSync(file)) return null;
  const now = stampOf(file);
  return now === stamp ? null : { text: fs.readFileSync(file, "utf8"), stamp: now };
}

module.exports = { makeFiles, readArca, writeSafe };
