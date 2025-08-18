var import_electron = require("electron");
import_electron.contextBridge.exposeInMainWorld("isElectron", true);
import_electron.contextBridge.exposeInMainWorld("electronCtx", {
    send: (channel, ...data) => {
        import_electron.ipcRenderer.send(channel, ...data);
    },
    receive: (channel, cb) => {
        import_electron.ipcRenderer.on(channel, (event, message) => cb(message));
    }
});
