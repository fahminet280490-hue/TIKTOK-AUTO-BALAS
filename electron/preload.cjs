const { contextBridge } = require("electron");

contextBridge.exposeInMainWorld("balasLiveDesktop", {
  platform: process.platform,
});
