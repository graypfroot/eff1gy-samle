const { contextBridge, ipcRenderer, webFrame } = require("electron");

contextBridge.exposeInMainWorld("desktop", {
  platform: process.platform,
  read: (file) => ipcRenderer.invoke("file:read", file),
  scanEmulators: (extra) => ipcRenderer.invoke("emu:scan", extra),
  pickFolder: () => ipcRenderer.invoke("emu:folder"),
  linkFind: (hosts) => ipcRenderer.invoke("link:find", hosts),
  setZoom: (zoom) => webFrame.setZoomFactor(zoom),
  accent: () => ipcRenderer.invoke("accent"),
  onAccent: (fn) => {
    const heard = (_e, c) => fn(c);
    ipcRenderer.on("accent", heard);
    return () => ipcRenderer.removeListener("accent", heard);
  },
  linkInstall: (hosts, typed) => ipcRenderer.invoke("link:install", hosts, typed),
  linkStopInstall: () => ipcRenderer.invoke("link:stopInstall"),
  onLinkInstalling: (fn) => {
    const heard = (_e, step) => fn(step);
    ipcRenderer.on("link:installing", heard);
    return () => ipcRenderer.removeListener("link:installing", heard);
  },
  linkList: (host, port, code) => ipcRenderer.invoke("link:list", host, port, code),
  linkGet: (host, port, id, media, code) => ipcRenderer.invoke("link:get", host, port, id, media, code),
});

contextBridge.exposeInMainWorld("samle", {
  load: () => ipcRenderer.invoke("lib:load"),
  store: (text) => ipcRenderer.invoke("lib:store", text),
  openSaves: () => ipcRenderer.invoke("save:open"),
  fresh: (file, stamp) => ipcRenderer.invoke("save:fresh", file, stamp),
  arca: (stamp) => ipcRenderer.invoke("arca:read", stamp),
  moving: {
    state: () => ipcRenderer.invoke("moving:state"),
    get: () => ipcRenderer.invoke("moving:get"),
    stop: () => ipcRenderer.invoke("moving:stop"),
    onStep: (fn) => {
      const heard = (_e, part) => fn(part);
      ipcRenderer.on("moving:step", heard);
      return () => ipcRenderer.removeListener("moving:step", heard);
    },
  },
  restart: () => ipcRenderer.invoke("app:restart"),
  onUpdate: (fn) => ipcRenderer.on("update", (_e, info) => fn(info)),
  installUpdate: () => ipcRenderer.invoke("update:install"),
  checkUpdates: () => ipcRenderer.invoke("update:check"),
  updateState: () => ipcRenderer.invoke("update:state"),
  version: () => ipcRenderer.invoke("app:version"),
});
