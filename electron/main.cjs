const { app, BrowserWindow, dialog, ipcMain, net, protocol, shell } = require("electron");
const fs = require("node:fs");
const path = require("node:path");
const { makeFiles, readArca, writeSafe } = require("./files.cjs");
const { parse, makeMoving, answer } = require("./moving.cjs");
const link = require("../eff1gy/electron/link.cjs");
const { answerInstalls } = require("../eff1gy/electron/install.cjs");
const { findSaves } = require("../eff1gy/electron/emulators.cjs");

const DEV = process.argv.includes("--dev");
let win = null;
let files = null;
let moving = null;
const folders = new Set();
const home = () => app.getPath("userData");
const filesOf = () => (files ??= makeFiles(home()));
const movingOf = () => (moving ??= makeMoving({ dir: path.join(home(), "animations"), list: require("./animations.json"), get: (url, init) => net.fetch(url, init), local: DEV && !process.env.SAMLE_FRESH ? path.join(__dirname, "..", "moving") : null }));
const library = () => path.join(home(), "library.json");

protocol.registerSchemesAsPrivileged([{ scheme: "samle", privileges: { standard: true, secure: true, stream: true, supportFetchAPI: true } }]);

ipcMain.handle("lib:load", () => (fs.existsSync(library()) ? fs.readFileSync(library(), "utf8") : null));
ipcMain.handle("lib:store", (_e, text) => {
  if (typeof text !== "string" || text.length > 64 * 1024 * 1024) throw new Error("bad library");
  fs.mkdirSync(home(), { recursive: true });
  writeSafe(library(), text);
  return true;
});

ipcMain.handle("save:open", async () => {
  const r = await dialog.showOpenDialog(win, { properties: ["openFile", "multiSelections"], filters: [{ name: "Save files", extensions: ["sav", "dat", "bin", "main", "dsv", "srm", "*"] }] });
  if (r.canceled) return [];
  return r.filePaths.map((f) => {
    filesOf().allow(f, true);
    return filesOf().read(f);
  });
});
ipcMain.handle("save:fresh", (_e, file, stamp) => {
  try {
    return filesOf().fresh(file, String(stamp ?? ""));
  } catch (e) {
    if (e.code === "ENOENT") return "gone";
    throw e;
  }
});
ipcMain.handle("file:read", (_e, file) => filesOf().read(file));
ipcMain.handle("arca:read", (_e, stamp) => readArca(path.join(app.getPath("appData"), "Eff1gy Arca", "bank.arca"), String(stamp ?? "")));

ipcMain.handle("emu:scan", async (_e, extra) => {
  const dirs = Array.isArray(extra) ? extra.map(String).filter((d) => folders.has(d)) : [];
  const found = await findSaves({ home: app.getPath("home"), appData: app.getPath("appData"), extra: dirs });
  for (const f of found) filesOf().allow(f.path, false);
  return found;
});
ipcMain.handle("emu:folder", async () => {
  const r = await dialog.showOpenDialog(win, { properties: ["openDirectory"] });
  const dir = r.canceled ? null : r.filePaths[0];
  if (dir) folders.add(dir);
  return dir ?? null;
});
ipcMain.handle("link:find", (_e, hosts) => link.find({ hosts: Array.isArray(hosts) ? hosts.map(String) : [] }));
answerInstalls(ipcMain, net);
ipcMain.handle("link:list", (_e, host, port, code) => link.list(String(host), Number(port), String(code ?? "")));
ipcMain.handle("link:get", async (_e, host, port, id, media, code) => new Uint8Array(await link.get(String(host), Number(port), String(id), Number(media), String(code ?? ""))));

ipcMain.handle("moving:state", () => movingOf().state());
ipcMain.handle("moving:stop", () => movingOf().stop());
ipcMain.handle("moving:get", async () => {
  let said = 0;
  const done = await movingOf().download((have, bytes) => {
    if (Date.now() - said < 150 && have < bytes) return;
    said = Date.now();
    if (win && !win.isDestroyed()) {
      win.webContents.send("moving:step", have / bytes);
      win.setProgressBar(have / bytes);
    }
  }).finally(() => win && !win.isDestroyed() && win.setProgressBar(-1));
  return done;
});
ipcMain.handle("app:restart", () => {
  app.relaunch(process.env.APPIMAGE ? { execPath: process.env.APPIMAGE, args: process.argv.slice(1) } : undefined);
  app.quit();
});

let updater = null;
let ready = null;
function setupUpdater() {
  if (!app.isPackaged) return;
  try {
    updater = require("electron-updater").autoUpdater;
  } catch {
    return;
  }
  updater.autoDownload = process.platform !== "darwin";
  updater.autoInstallOnAppQuit = true;
  updater.on("update-available", (i) => process.platform === "darwin" && win?.webContents.send("update", { version: i.version, mac: true }));
  updater.on("update-downloaded", (i) => {
    ready = i.version;
    win?.webContents.send("update", { version: i.version });
  });
  updater.on("error", () => {});
  const check = () => updater.checkForUpdates().catch(() => {});
  check();
  setInterval(check, 4 * 60 * 60 * 1000);
}
ipcMain.handle("update:install", () => {
  if (ready && updater) updater.quitAndInstall(true, true);
});

function open() {
  win = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 900,
    minHeight: 620,
    title: "Eff1gy Samle",
    icon: path.join(__dirname, "..", "build", "icon.png"),
    backgroundColor: "#0a0b10",
    autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, "preload.cjs"), contextIsolation: true, sandbox: true, nodeIntegration: false },
  });
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith("https://github.com/graypfroot/")) void shell.openExternal(url);
    return { action: "deny" };
  });
  win.webContents.on("will-navigate", (e) => e.preventDefault());
  if (DEV) win.loadURL("http://localhost:5194");
  else win.loadFile(path.join(__dirname, "..", "dist", "index.html"));
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (!win) return;
    if (win.isMinimized()) win.restore();
    win.focus();
  });
  app.whenReady().then(() => {
    protocol.handle("samle", (req) => {
      const what = parse(req.url);
      const data = what && movingOf().read(what);
      return data ? answer(data, req.headers.get("range")) : new Response(null, { status: 404 });
    });
    open();
    setupUpdater();
  });
}
app.on("window-all-closed", () => app.quit());
