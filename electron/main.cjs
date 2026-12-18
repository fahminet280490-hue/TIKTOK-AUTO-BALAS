const { app, BrowserWindow, shell } = require("electron");
const { spawn } = require("child_process");
const fs = require("fs");
const http = require("http");
const net = require("net");
const path = require("path");

let mainWindow = null;
let serverProcess = null;

function findFreePort(preferred = 3000) {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.unref();
    server.on("error", () => {
      const fallback = net.createServer();
      fallback.unref();
      fallback.on("error", reject);
      fallback.listen(0, "127.0.0.1", () => {
        const addr = fallback.address();
        fallback.close(() => resolve(addr.port));
      });
    });
    server.listen(preferred, "127.0.0.1", () => {
      const addr = server.address();
      server.close(() => resolve(addr.port));
    });
  });
}

function waitForServer(port, timeoutMs = 15000) {
  const start = Date.now();
  return new Promise((resolve, reject) => {
    const poll = () => {
      const req = http.get(`http://127.0.0.1:${port}/api/health`, (res) => {
        res.resume();
        if (res.statusCode === 200) {
          resolve();
        } else {
          retry();
        }
      });
      req.on("error", retry);
      req.end();
    };

    const retry = () => {
      if (Date.now() - start >= timeoutMs) {
        reject(new Error("Backend server BalasLive gagal aktif tepat waktu."));
        return;
      }
      setTimeout(poll, 250);
    };

    poll();
  });
}

function loadOptionalEnvFile(filePath, targetEnv) {
  if (!fs.existsSync(filePath)) return;
  const content = fs.readFileSync(filePath, "utf8");
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIndex = trimmed.indexOf("=");
    if (eqIndex <= 0) continue;
    const key = trimmed.slice(0, eqIndex).trim();
    let val = trimmed.slice(eqIndex + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!targetEnv[key]) {
      targetEnv[key] = val;
    }
  }
}

async function startBackendServer() {
  const port = await findFreePort(3000);
  const appRoot = app.isPackaged ? path.join(process.resourcesPath, "app.asar") : path.resolve(__dirname, "..");
  const serverEntry = path.join(appRoot, "dist-server", "server.mjs");
  const distDir = path.join(appRoot, "dist");

  const env = {
    ...process.env,
    ELECTRON_RUN_AS_NODE: "1",
    NODE_ENV: "production",
    PORT: String(port),
    BALASLIVE_DIST_DIR: distDir,
  };

  loadOptionalEnvFile(path.join(app.getPath("userData"), ".env"), env);
  loadOptionalEnvFile(path.join(path.dirname(process.execPath), ".env"), env);

  serverProcess = spawn(process.execPath, [serverEntry], {
    env,
    cwd: app.isPackaged ? path.dirname(process.execPath) : appRoot,
    stdio: "pipe",
  });

  serverProcess.stderr.on("data", (chunk) => {
    console.error("[BalasLive Server]", String(chunk));
  });

  await waitForServer(port);
  return port;
}

async function createWindow() {
  const port = await startBackendServer();

  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 700,
    title: "BalasLive — Asisten Komentar TikTok Live",
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (
      url.startsWith("https://accounts.google.com") ||
      url.includes("firebaseapp.com/__/auth")
    ) {
      return { action: "allow" };
    }
    void shell.openExternal(url);
    return { action: "deny" };
  });

  await mainWindow.loadURL(`http://127.0.0.1:${port}`);

  mainWindow.on("closed", () => {
    mainWindow = null;
  });
}

app.whenReady().then(() => {
  void createWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      void createWindow();
    }
  });
});

app.on("before-quit", () => {
  if (serverProcess && !serverProcess.killed) {
    serverProcess.kill();
  }
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});
