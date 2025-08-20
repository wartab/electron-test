import {app, BrowserWindow, ipcMain} from "electron";
import electronUpdater from "electron-updater";
import * as fs from "node:fs";
import * as os from "node:os";
import path from "node:path";
import {fileURLToPath} from "node:url";

const autoUpdater = electronUpdater.autoUpdater;
const dirName = path.dirname(fileURLToPath(import.meta.url));

const isDev = !app.isPackaged; // Electron détecte si l'app est en mode dev

// 🔍 chemin vers version.json
const versionPath = isDev
    ? path.join(__dirname, 'version.json') // En dev : relatif à ton dossier source
    : path.join(process.resourcesPath, 'version.json'); // En prod : dans /resources



const incompatibleVersion = 3;

const osVersion = os.release();
const osPlateform = os.platform();3

/**
 * @type {Electron.CrossProcessExports.BrowserWindow}
 */
let window;

function ipcSend(channel, ...args) {
    window.webContents.send(channel, ...args);
}

let autoUpdaterRegistered = false;

function findCompatibleVersion() {

    try {
        const rawData = fs.readFileSync(versionPath, 'utf-8');
        const versions = JSON.parse(rawData);

        let v =  versions.find((v) => osVersion > v.minWindowsVersion);
        console.log("compatible : " + v.version);
        return v;

    } catch (e) {
        console.error("[Updater] Erreur lecture fichier versions.json :", e);
        return null;
    }
}

function setUpUpdateConfig() {
    const compatible  = findCompatibleVersion();

    if (compatible) {
        autoUpdater.setFeedURL({
            provider: "generic",
            url: compatible.url});
    } else {
        console.log("Aucune version dipsonible");
    }

}

function registerAutoUpdater() {
    if (autoUpdaterRegistered) {
        return;
    }

    autoUpdaterRegistered = true;

    let downloadStarted = false;

    autoUpdater.autoDownload = false;
    setUpUpdateConfig();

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
        console.log("Requested update : " +  autoUpdater.getFeedURL());
        if (downloadStarted) {
            return;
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