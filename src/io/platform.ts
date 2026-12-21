export interface DiskPluginPayload {
  id: string;
  filePath: string;
  code: string;
  error?: string;
}

export interface ImportedFilePayload {
  filePath: string;
  name: string;
  ext: string;
  textContent?: string;
  base64Content?: string;
}

export interface ExportFilter {
  name: string;
  extensions: string[];
}

export interface UpdaterBuildInfo {
  version: string;
  commit: string;
  shortCommit: string;
  branch: string;
  builtAt: string;
  defaultRepoDir: string;
}

export interface UpdaterCommit {
  hash: string;
  shortHash: string;
  date: string;
  author: string;
  subject: string;
}

export interface UpdateCheckResult {
  ok: boolean;
  repoDir: string | null;
  branch: string;
  currentCommit: string;
  currentShortCommit: string;
  remoteCommit: string;
  remoteShortCommit: string;
  aheadCount: number;
  behindCount: number;
  dirty: boolean;
  dirtyFiles: string[];
  commits: UpdaterCommit[];
  checkedAt: string;
  error?: string;
}

export interface UpdateProgressEvent {
  stage:
    | 'checking'
    | 'pulling'
    | 'installing'
    | 'packaging'
    | 'building'
    | 'installing-app'
    | 'done'
    | 'error';
  message: string;
  logLine?: string;
  percent: number;
}

export interface UpdateApplyResult {
  ok: boolean;
  updated: boolean;
  mode: 'up-to-date' | 'build-only' | 'macos-app-relaunch';
  previousCommit: string;
  newCommit: string;
  requiresRelaunch: boolean;
  message: string;
  error?: string;
}

export interface UpdaterInfo {
  buildInfo: UpdaterBuildInfo;
  repoDir: string | null;
  isPackaged: boolean;
  platform: string;
}

export interface UpdaterBridge {
  getInfo: () => Promise<UpdaterInfo>;
  setRepoDir: (dir: string) => Promise<{ ok: boolean; repoDir?: string; error?: string }>;
  pickRepoDir: () => Promise<{ canceled?: boolean; ok: boolean; repoDir?: string; error?: string }>;
  check: () => Promise<UpdateCheckResult>;
  apply: () => Promise<UpdateApplyResult>;
  relaunch: () => Promise<void>;
  onProgress: (callback: (evt: UpdateProgressEvent) => void) => () => void;
}

export interface RecoverySnapshot {
  version: 1;
  savedAt: string;
  reason: 'autosave' | 'pre-update';
  filePath: string | null;
  isDirty: boolean;
  documentJson: string;
}

export interface RecoveryBridge {
  save: (snapshot: RecoverySnapshot) => Promise<{ ok: boolean; path?: string }>;
  load: () => Promise<RecoverySnapshot | null>;
  clear: () => Promise<{ ok: boolean }>;
}

export interface DesktopBridge {
  isDesktop: boolean;
  platform: string;
  openFileDialog: () => Promise<{ filePath: string; content: string } | null>;
  readFile: (filePath: string) => Promise<string>;
  writeFile: (filePath: string, content: string) => Promise<{ ok: boolean; filePath: string }>;
  saveFileDialog: (
    defaultName: string,
    content: string,
  ) => Promise<{ filePath: string } | null>;
  importFileDialog: () => Promise<ImportedFilePayload | null>;
  exportFileDialog: (
    defaultName: string,
    filters: ExportFilter[],
    content: string,
    encoding?: 'utf8' | 'base64',
  ) => Promise<{ filePath: string } | null>;
  exportPdfDialog: (defaultName: string) => Promise<{ filePath: string } | null>;
  openImageDialog: () => Promise<{ name: string; dataUrl: string } | null>;
  getPluginsDir: () => Promise<string>;
  loadDiskPlugins: () => Promise<DiskPluginPayload[]>;
  openPluginsFolder: () => Promise<void>;
  setWindowTitle: (title: string) => Promise<void>;
  onMenuAction: (callback: (action: string) => void) => () => void;
  onOpenFileFromOS: (callback: (payload: { filePath: string; content: string }) => void) => () => void;
  updater?: UpdaterBridge;
  recovery?: RecoveryBridge;
}

declare global {
  interface Window {
    mindflowDesktop?: DesktopBridge;
  }
}

export function getDesktopBridge(): DesktopBridge | null {
  if (typeof window !== 'undefined' && window.mindflowDesktop) {
    return window.mindflowDesktop;
  }
  return null;
}

export function triggerBrowserDownload(
  filename: string,
  content: string | Uint8Array,
  mimeType = 'text/plain;charset=utf-8',
): void {
  const blobPart: BlobPart =
    typeof content === 'string'
      ? content
      : new Uint8Array(content).buffer;
  const blob = new Blob([blobPart], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function triggerBrowserDataUrlDownload(filename: string, dataUrl: string): void {
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

export function pickBrowserFile(accept: string): Promise<File | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept;
    input.style.display = 'none';
    document.body.appendChild(input);

    const cleanup = () => {
      input.remove();
    };

    input.addEventListener('change', () => {
      const file = input.files?.[0] ?? null;
      cleanup();
      resolve(file);
    });
    input.addEventListener('cancel', () => {
      cleanup();
      resolve(null);
    });
    input.click();
  });
}

export function base64ToUint8Array(base64: string): Uint8Array {
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}
