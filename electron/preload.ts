import { contextBridge, ipcRenderer } from 'electron';

export interface ExportFilter {
  name: string;
  extensions: string[];
}

const desktopBridge = {
  isDesktop: true,
  platform: process.platform,

  openFileDialog: () => ipcRenderer.invoke('file:open-dialog'),
  readFile: (filePath: string) => ipcRenderer.invoke('file:read', filePath),
  writeFile: (filePath: string, content: string) =>
    ipcRenderer.invoke('file:write', filePath, content),
  saveFileDialog: (defaultName: string, content: string) =>
    ipcRenderer.invoke('file:save-dialog', defaultName, content),
  importFileDialog: () => ipcRenderer.invoke('file:import-dialog'),
  exportFileDialog: (
    defaultName: string,
    filters: ExportFilter[],
    content: string,
    encoding: 'utf8' | 'base64' = 'utf8',
  ) => ipcRenderer.invoke('file:export-dialog', defaultName, filters, content, encoding),
  exportPdfDialog: (defaultName: string) =>
    ipcRenderer.invoke('file:export-pdf', defaultName),
  openImageDialog: () => ipcRenderer.invoke('file:open-image-dialog'),

  getPluginsDir: () => ipcRenderer.invoke('plugins:get-dir'),
  loadDiskPlugins: () => ipcRenderer.invoke('plugins:load-all'),
  openPluginsFolder: () => ipcRenderer.invoke('plugins:open-folder'),

  setWindowTitle: (title: string) => ipcRenderer.invoke('window:set-title', title),

  onMenuAction: (callback: (action: string) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, action: string) => {
      callback(action);
    };
    ipcRenderer.on('menu:action', listener);
    return () => {
      ipcRenderer.removeListener('menu:action', listener);
    };
  },

  onOpenFileFromOS: (
    callback: (payload: { filePath: string; content: string }) => void,
  ) => {
    const listener = (
      _event: Electron.IpcRendererEvent,
      payload: { filePath: string; content: string },
    ) => {
      callback(payload);
    };
    ipcRenderer.on('file:opened-from-os', listener);
    return () => {
      ipcRenderer.removeListener('file:opened-from-os', listener);
    };
  },

  updater: {
    getInfo: () => ipcRenderer.invoke('updater:get-info'),
    setRepoDir: (dir: string) => ipcRenderer.invoke('updater:set-repo-dir', dir),
    pickRepoDir: () => ipcRenderer.invoke('updater:pick-repo-dir'),
    check: () => ipcRenderer.invoke('updater:check'),
    apply: () => ipcRenderer.invoke('updater:apply'),
    relaunch: () => ipcRenderer.invoke('updater:relaunch'),
    onProgress: (callback: (evt: unknown) => void) => {
      const listener = (_event: Electron.IpcRendererEvent, evt: unknown) => {
        callback(evt);
      };
      ipcRenderer.on('updater:progress', listener);
      return () => {
        ipcRenderer.removeListener('updater:progress', listener);
      };
    },
  },

  recovery: {
    save: (snapshot: unknown) => ipcRenderer.invoke('recovery:save', snapshot),
    load: () => ipcRenderer.invoke('recovery:load'),
    clear: () => ipcRenderer.invoke('recovery:clear'),
  },
};

contextBridge.exposeInMainWorld('mindflowDesktop', desktopBridge);
