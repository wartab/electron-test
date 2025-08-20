import {app, BrowserWindow, ipcMain} from "electron";
import electronUpdater from "electron-updater";
import path from "node:path";
import {fileURLToPath} from "node:url";

const autoUpdater = electronUpdater.autoUpdater;
const dirName = path.dirname(fileURLToPath(import.meta.url));



const incompatibleVersion = 3;


/**
 * @type {Electron.CrossProcessExports.BrowserWindow}
 */
let window;

function ipcSend(channel, ...args) {
    window.webContents.send(channel, ...args);
}

let autoUpdaterRegistered = false;

function registerAutoUpdater() {
    if (autoUpdaterRegistered) {
        return;
    }

    autoUpdaterRegistered = true;

    let downloadStarted = false;

    autoUpdater.autoDownload = false;

    autoUpdater.on("checking-for-update", () => {
        ipcSend("electron-updater", {type: "checking-for-update"});
    });

    autoUpdater.on("update-available", info => {
        ipcSend("electron-updater", {type: "update-available", data: info});
    });

    autoUpdater.on("update-not-available", info => {
        ipcSend("electron-updater", {type: "update-not-available", data: info});
    });

    autoUpdater.on("download-progress", progress => {
        downloadStarted = true;
        ipcSend("electron-updater", {type: "download-progress", data: progress});
    });

    autoUpdater.on("error", error => {
        ipcSend("electron-updater", {type: "error", data: error});
    });

    autoUpdater.on("update-downloaded", info => {
        downloadStarted = true;
        ipcSend("electron-updater", {type: "update-downloaded", data: info});

        setTimeout(() => {
            try {
                autoUpdater.quitAndInstall(true, true);
            } catch (e) {
                ipcSend("electron-updater", {type: "error", data: e.message});
            }
        }, 1500);
    });

    ipcMain.on("request-update", () => {
        if (downloadStarted) {
            return;
        }

        if (incompatibleVersion ===  3) {
            autoUpdater.channel = "v2";
        } else {
            autoUpdater.channel = "v3";
        }

        try {
            autoUpdater.downloadUpdate().catch(e => {
                ipcSend("electron-updater", {type: "error", data: e});
            });

            downloadStarted = true;
        } catch {
            ipcSend("electron-updater", {type: "error", data: e.message});
        }
    });

    try {
        autoUpdater.checkForUpdates();
    } catch {
        setTimeout(() => autoUpdater.checkForUpdates(), 2000);
    }
}

app.whenReady().then(() => {
    if (process.platform === "win32") {
        app.setAppUserModelId("Electron-Test");
    }

    window = new BrowserWindow({
        webPreferences: {
            devTools: true,
            webSecurity: true,
            defaultEncoding: "UTF-8",
            nodeIntegration: false,
            contextIsolation: true,
            sandbox: true,
            preload: path.join(dirName, "preload.js"),
        },
        backgroundColor: "#ffffff",
        title: "Electron-Test"
    });

    window.on("closed", () => {
        window = null;
    });

    window.loadURL("file://" + dirName + "/index.html");

    app.on("window-all-closed", () => {
        if (process.platform !== "darwin") {
            app.quit();
        }
    });

    registerAutoUpdater();
});