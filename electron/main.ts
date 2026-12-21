import { app, BrowserWindow, dialog, ipcMain, Menu, shell } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { loadPluginsFromDisk, resolvePluginsDirectory } from './pluginDiskLoader';
import {
  clearRecoverySnapshot,
  loadRecoverySnapshot,
  RecoverySnapshot,
  saveRecoverySnapshot,
} from './recovery';
import {
  applyUpdate,
  checkForUpdates,
  getBuildInfo,
  resolveRepoDir,
  setRepoDir,
} from './updater';

if (process.env.MINDFLOW_USER_DATA_DIR) {
  app.setPath('userData', path.resolve(process.env.MINDFLOW_USER_DATA_DIR));
}

let mainWindow: BrowserWindow | null = null;
let pendingOpenFilePath: string | null = null;

function sendMenuAction(action: string): void {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('menu:action', action);
  }
}

function createAppMenu(): void {
  const isMac = process.platform === 'darwin';
  const template: Electron.MenuItemConstructorOptions[] = [
    ...(isMac
      ? [
          {
            label: app.name,
            submenu: [
              { role: 'about' as const },
              {
                label: 'Check for Updates...',
                click: () => sendMenuAction('app:check-updates'),
              },
              { type: 'separator' as const },
              {
                label: 'Command Palette...',
                accelerator: 'CmdOrCtrl+K',
                click: () => sendMenuAction('view:command-palette'),
              },
              { type: 'separator' as const },
              { role: 'hide' as const },
              { role: 'hideOthers' as const },
              { role: 'unhide' as const },
              { type: 'separator' as const },
              { role: 'quit' as const },
            ],
          },
        ]
      : []),
    {
      label: 'File',
      submenu: [
        {
          label: 'New Mind Map',
          accelerator: 'CmdOrCtrl+N',
          click: () => sendMenuAction('file:new'),
        },
        {
          label: 'Open...',
          accelerator: 'CmdOrCtrl+O',
          click: () => sendMenuAction('file:open'),
        },
        {
          label: 'Import (.mindnode, OPML, Markdown, FreeMind)...',
          accelerator: 'CmdOrCtrl+Shift+I',
          click: () => sendMenuAction('file:import'),
        },
        { type: 'separator' },
        {
          label: 'Save',
          accelerator: 'CmdOrCtrl+S',
          click: () => sendMenuAction('file:save'),
        },
        {
          label: 'Save As...',
          accelerator: 'CmdOrCtrl+Shift+S',
          click: () => sendMenuAction('file:save-as'),
        },
        { type: 'separator' },
        {
          label: 'Export',
          submenu: [
            { label: 'Markdown (.md)', click: () => sendMenuAction('file:export-markdown') },
            { label: 'OPML (.opml)', click: () => sendMenuAction('file:export-opml') },
            { label: 'SVG Vector (.svg)', click: () => sendMenuAction('file:export-svg') },
            { label: 'PNG Image (.png)', click: () => sendMenuAction('file:export-png') },
            { label: 'PDF Document (.pdf)', click: () => sendMenuAction('file:export-pdf') },
          ],
        },
        ...(isMac ? [] : [{ type: 'separator' as const }, { role: 'quit' as const }]),
      ],
    },
    {
      label: 'Edit',
      submenu: [
        {
          label: 'Undo',
          accelerator: 'CmdOrCtrl+Z',
          click: () => sendMenuAction('edit:undo'),
        },
        {
          label: 'Redo',
          accelerator: 'CmdOrCtrl+Shift+Z',
          click: () => sendMenuAction('edit:redo'),
        },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'selectAll' },
        { type: 'separator' },
        {
          label: 'Find in Map...',
          accelerator: 'CmdOrCtrl+F',
          click: () => sendMenuAction('edit:find'),
        },
      ],
    },
    {
      label: 'Node',
      submenu: [
        {
          label: 'Add Child Node',
          click: () => sendMenuAction('node:add-child'),
        },
        {
          label: 'Add Sibling Node',
          click: () => sendMenuAction('node:add-sibling'),
        },
        {
          label: 'Toggle Task',
          accelerator: 'CmdOrCtrl+T',
          click: () => sendMenuAction('node:toggle-task'),
        },
        {
          label: 'Fold / Unfold Branch',
          accelerator: 'CmdOrCtrl+.',
          click: () => sendMenuAction('node:toggle-fold'),
        },
        {
          label: 'Add Cross-Connection',
          accelerator: 'CmdOrCtrl+L',
          click: () => sendMenuAction('node:connect'),
        },
        { type: 'separator' },
        {
          label: 'Reorganize Layout',
          accelerator: 'CmdOrCtrl+Alt+L',
          click: () => sendMenuAction('view:reorganize'),
        },
      ],
    },
    {
      label: 'View',
      submenu: [
        {
          label: 'Command Palette...',
          accelerator: 'CmdOrCtrl+K',
          click: () => sendMenuAction('view:command-palette'),
        },
        {
          label: 'Quick Entry...',
          accelerator: 'CmdOrCtrl+Shift+E',
          click: () => sendMenuAction('view:quick-entry'),
        },
        {
          label: 'Focus Mode',
          accelerator: 'CmdOrCtrl+Shift+F',
          click: () => sendMenuAction('view:focus-mode'),
        },
        { type: 'separator' },
        {
          label: 'Toggle Outline Sidebar',
          accelerator: 'CmdOrCtrl+Shift+1',
          click: () => sendMenuAction('view:toggle-sidebar'),
        },
        {
          label: 'Toggle Inspector',
          accelerator: 'CmdOrCtrl+Shift+2',
          click: () => sendMenuAction('view:toggle-inspector'),
        },
        { type: 'separator' },
        {
          label: 'Zoom In',
          accelerator: 'CmdOrCtrl+=',
          click: () => sendMenuAction('view:zoom-in'),
        },
        {
          label: 'Zoom Out',
          accelerator: 'CmdOrCtrl+-',
          click: () => sendMenuAction('view:zoom-out'),
        },
        {
          label: 'Fit to Screen',
          accelerator: 'CmdOrCtrl+0',
          click: () => sendMenuAction('view:fit'),
        },
      ],
    },
    {
      label: 'Plugins',
      submenu: [
        {
          label: 'Reload Disk Plugins',
          click: () => sendMenuAction('plugins:reload'),
        },
        {
          label: 'Open Plugins Folder',
          click: async () => {
            const dir = resolvePluginsDirectory(app.getPath('userData'));
            await shell.openPath(dir);
          },
        },
      ],
    },
    {
      label: 'Window',
      submenu: [
        { role: 'minimize' },
        { role: 'zoom' },
        ...(isMac ? [{ type: 'separator' as const }, { role: 'front' as const }] : []),
      ],
    },
    ...(isMac
      ? []
      : [
          {
            label: 'Help',
            submenu: [
              {
                label: 'Check for Updates...',
                click: () => sendMenuAction('app:check-updates'),
              },
            ],
          },
        ]),
  ];

  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function registerIpcHandlers(): void {
  ipcMain.handle('file:open-dialog', async () => {
    if (!mainWindow) return null;
    const res = await dialog.showOpenDialog(mainWindow, {
      title: 'Open MindFlow Map',
      properties: ['openFile'],
      filters: [
        { name: 'MindFlow Maps', extensions: ['json', 'mindflow'] },
        { name: 'All Files', extensions: ['*'] },
      ],
    });
    if (res.canceled || res.filePaths.length === 0) return null;
    const filePath = res.filePaths[0];
    const content = fs.readFileSync(filePath, 'utf8');
    return { filePath, content };
  });

  ipcMain.handle('file:read', async (_event, filePath: string) => {
    return fs.readFileSync(filePath, 'utf8');
  });

  ipcMain.handle('file:write', async (_event, filePath: string, content: string) => {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, content, 'utf8');
    return { ok: true, filePath };
  });

  ipcMain.handle(
    'file:save-dialog',
    async (_event, defaultName: string, content: string) => {
      if (!mainWindow) return null;
      const safeName = defaultName.endsWith('.mindflow.json')
        ? defaultName
        : `${defaultName}.mindflow.json`;
      const res = await dialog.showSaveDialog(mainWindow, {
        title: 'Save MindFlow Map',
        defaultPath: safeName,
        filters: [{ name: 'MindFlow Map (.mindflow.json)', extensions: ['mindflow.json', 'json'] }],
      });
      if (res.canceled || !res.filePath) return null;
      fs.writeFileSync(res.filePath, content, 'utf8');
      return { filePath: res.filePath };
    },
  );

  ipcMain.handle('file:import-dialog', async () => {
    if (!mainWindow) return null;
    const res = await dialog.showOpenDialog(mainWindow, {
      title: 'Import Mind Map',
      properties: ['openFile'],
      filters: [
        {
          name: 'Supported Mind Maps',
          extensions: ['mindnode', 'opml', 'md', 'markdown', 'mm', 'txt', 'json'],
        },
        { name: 'All Files', extensions: ['*'] },
      ],
    });
    if (res.canceled || res.filePaths.length === 0) return null;
    const filePath = res.filePaths[0];
    const ext = path.extname(filePath).toLowerCase();
    const name = path.basename(filePath);
    if (ext === '.mindnode') {
      const stat = fs.statSync(filePath);
      if (stat.isDirectory()) {
        // macOS bundle directory: look for contents.xml inside
        const xmlPath = path.join(filePath, 'contents.xml');
        if (fs.existsSync(xmlPath)) {
          return {
            filePath,
            name,
            ext,
            textContent: fs.readFileSync(xmlPath, 'utf8'),
          };
        }
      }
      const buf = fs.readFileSync(filePath);
      return {
        filePath,
        name,
        ext,
        base64Content: buf.toString('base64'),
      };
    }

    return {
      filePath,
      name,
      ext,
      textContent: fs.readFileSync(filePath, 'utf8'),
    };
  });

  ipcMain.handle(
    'file:export-dialog',
    async (
      _event,
      defaultName: string,
      filters: { name: string; extensions: string[] }[],
      content: string,
      encoding: 'utf8' | 'base64' = 'utf8',
    ) => {
      if (!mainWindow) return null;
      const res = await dialog.showSaveDialog(mainWindow, {
        title: 'Export Mind Map',
        defaultPath: defaultName,
        filters,
      });
      if (res.canceled || !res.filePath) return null;
      if (encoding === 'base64') {
        const clean = content.replace(/^data:[^;]+;base64,/, '');
        fs.writeFileSync(res.filePath, Buffer.from(clean, 'base64'));
      } else {
        fs.writeFileSync(res.filePath, content, 'utf8');
      }
      return { filePath: res.filePath };
    },
  );

  ipcMain.handle('file:export-pdf', async (_event, defaultName: string) => {
    if (!mainWindow) return null;
    const res = await dialog.showSaveDialog(mainWindow, {
      title: 'Export PDF',
      defaultPath: defaultName.endsWith('.pdf') ? defaultName : `${defaultName}.pdf`,
      filters: [{ name: 'PDF Document', extensions: ['pdf'] }],
    });
    if (res.canceled || !res.filePath) return null;
    const pdfBuf = await mainWindow.webContents.printToPDF({
      landscape: true,
      printBackground: true,
      pageSize: 'A4',
    });
    fs.writeFileSync(res.filePath, pdfBuf);
    return { filePath: res.filePath };
  });

  ipcMain.handle('file:open-image-dialog', async () => {
    if (!mainWindow) return null;
    const res = await dialog.showOpenDialog(mainWindow, {
      title: 'Attach Image to Node',
      properties: ['openFile'],
      filters: [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif', 'svg'] }],
    });
    if (res.canceled || res.filePaths.length === 0) return null;
    const filePath = res.filePaths[0];
    const ext = path.extname(filePath).toLowerCase().replace('.', '');
    const mime =
      ext === 'svg'
        ? 'image/svg+xml'
        : ext === 'jpg' || ext === 'jpeg'
          ? 'image/jpeg'
          : `image/${ext}`;
    const dataUrl = `data:${mime};base64,${fs.readFileSync(filePath).toString('base64')}`;
    return { name: path.basename(filePath), dataUrl };
  });

  ipcMain.handle('plugins:get-dir', async () => {
    return resolvePluginsDirectory(app.getPath('userData'));
  });

  ipcMain.handle('plugins:load-all', async () => {
    return loadPluginsFromDisk(app.getPath('userData'));
  });

  ipcMain.handle('plugins:open-folder', async () => {
    const dir = resolvePluginsDirectory(app.getPath('userData'));
    await shell.openPath(dir);
  });

  ipcMain.handle('window:set-title', async (_event, title: string) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.setTitle(title);
    }
  });

  ipcMain.handle('updater:get-info', async () => {
    const userDataDir = app.getPath('userData');
    return {
      buildInfo: getBuildInfo(),
      repoDir: resolveRepoDir(userDataDir),
      isPackaged: app.isPackaged,
      platform: process.platform,
    };
  });

  ipcMain.handle('updater:set-repo-dir', async (_event, dir: string) => {
    return setRepoDir(app.getPath('userData'), dir);
  });

  ipcMain.handle('updater:pick-repo-dir', async () => {
    if (!mainWindow) return { canceled: true, ok: false };
    const res = await dialog.showOpenDialog(mainWindow, {
      title: 'Select MindFlow Git Repository Folder',
      properties: ['openDirectory'],
    });
    if (res.canceled || res.filePaths.length === 0) {
      return { canceled: true, ok: false };
    }
    const result = setRepoDir(app.getPath('userData'), res.filePaths[0]);
    return { canceled: false, ...result };
  });

  ipcMain.handle('updater:check', async () => {
    const userDataDir = app.getPath('userData');
    const runningCommit =
      app.isPackaged && !process.env.MINDFLOW_REPO_DIR ? getBuildInfo().commit : undefined;
    return checkForUpdates(userDataDir, { runningCommit });
  });

  ipcMain.handle('updater:apply', async () => {
    const userDataDir = app.getPath('userData');
    const runningCommit =
      app.isPackaged && !process.env.MINDFLOW_REPO_DIR ? getBuildInfo().commit : undefined;
    return applyUpdate(
      userDataDir,
      (evt) => {
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('updater:progress', evt);
        }
      },
      {
        isPackaged: app.isPackaged,
        runningCommit,
        execPath: process.execPath,
        onBeforeRelaunchQuit: () => app.quit(),
      },
    );
  });

  ipcMain.handle('updater:relaunch', async () => {
    app.relaunch();
    app.exit(0);
  });

  ipcMain.handle('recovery:save', async (_event, snapshot: RecoverySnapshot) => {
    return saveRecoverySnapshot(app.getPath('userData'), snapshot);
  });

  ipcMain.handle('recovery:load', async () => {
    return loadRecoverySnapshot(app.getPath('userData'));
  });

  ipcMain.handle('recovery:clear', async () => {
    return clearRecoverySnapshot(app.getPath('userData'));
  });
}

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1380,
    height: 880,
    minWidth: 960,
    minHeight: 620,
    backgroundColor: '#0C0D0F',
    title: 'MindFlow',
    titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'default',
    trafficLightPosition: process.platform === 'darwin' ? { x: 14, y: 14 } : undefined,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  const devUrl = process.env.VITE_DEV_SERVER_URL;
  if (devUrl) {
    void mainWindow.loadURL(devUrl);
  } else {
    void mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }

  mainWindow.webContents.on('did-finish-load', () => {
    if (pendingOpenFilePath && fs.existsSync(pendingOpenFilePath)) {
      const content = fs.readFileSync(pendingOpenFilePath, 'utf8');
      mainWindow?.webContents.send('file:opened-from-os', {
        filePath: pendingOpenFilePath,
        content,
      });
      pendingOpenFilePath = null;
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.on('open-file', (event, filePath) => {
  event.preventDefault();
  if (mainWindow && !mainWindow.isDestroyed() && fs.existsSync(filePath)) {
    const content = fs.readFileSync(filePath, 'utf8');
    mainWindow.webContents.send('file:opened-from-os', { filePath, content });
  } else {
    pendingOpenFilePath = filePath;
  }
});

app.whenReady().then(() => {
  createAppMenu();
  registerIpcHandlers();
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
