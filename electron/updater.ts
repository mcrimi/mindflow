import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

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

declare const __MINDFLOW_BUILD_INFO__: UpdaterBuildInfo | undefined;

function readFallbackPackageVersion(): string {
  try {
    const pkgPath = path.resolve(process.cwd(), 'package.json');
    if (fs.existsSync(pkgPath)) {
      const parsed = JSON.parse(fs.readFileSync(pkgPath, 'utf8')) as { version?: unknown };
      if (typeof parsed.version === 'string' && parsed.version) {
        return parsed.version;
      }
    }
  } catch {
    /* ignore */
  }
  return '1.0.0';
}

export function getBuildInfo(): UpdaterBuildInfo {
  if (typeof __MINDFLOW_BUILD_INFO__ !== 'undefined' && __MINDFLOW_BUILD_INFO__) {
    return __MINDFLOW_BUILD_INFO__;
  }
  return {
    version: readFallbackPackageVersion(),
    commit: 'dev',
    shortCommit: 'dev',
    branch: 'main',
    builtAt: '',
    defaultRepoDir: process.cwd(),
  };
}

function getConfigPath(userDataDir: string): string {
  return path.join(userDataDir, 'updater-config.json');
}

function isValidGitRepo(dir: string | undefined | null): dir is string {
  if (!dir) return false;
  try {
    const resolved = path.resolve(dir);
    return fs.existsSync(resolved) && fs.existsSync(path.join(resolved, '.git'));
  } catch {
    return false;
  }
}

export function resolveRepoDir(userDataDir: string): string | null {
  const candidates: (string | undefined)[] = [];

  if (process.env.MINDFLOW_REPO_DIR) {
    candidates.push(process.env.MINDFLOW_REPO_DIR);
  }

  try {
    const cfgPath = getConfigPath(userDataDir);
    if (fs.existsSync(cfgPath)) {
      const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as { repoDir?: unknown };
      if (typeof parsed.repoDir === 'string') {
        candidates.push(parsed.repoDir);
      }
    }
  } catch {
    /* ignore malformed updater config */
  }

  candidates.push(getBuildInfo().defaultRepoDir);
  candidates.push(process.cwd());

  const home = os.homedir();
  candidates.push(
    path.join(home, 'Documents/GitHub/mcrimi/mindflow'),
    path.join(home, 'Documents/GitHub/mindflow'),
    path.join(home, 'mindflow'),
    path.join(home, 'Projects/mindflow'),
    path.join(home, 'Documents/GitHub/mcrimi/mindnode'),
    path.join(home, 'Documents/GitHub/mindnode'),
    path.join(home, 'mindnode'),
    path.join(home, 'Projects/mindnode'),
  );

  for (const candidate of candidates) {
    if (isValidGitRepo(candidate)) {
      return path.resolve(candidate);
    }
  }
  return null;
}

export function setRepoDir(
  userDataDir: string,
  dir: string,
): { ok: boolean; repoDir?: string; error?: string } {
  if (!dir || typeof dir !== 'string') {
    return { ok: false, error: 'Please provide a valid directory path.' };
  }
  const resolved = path.resolve(dir);
  if (!isValidGitRepo(resolved)) {
    return { ok: false, error: 'Selected folder does not contain a .git repository.' };
  }
  fs.mkdirSync(userDataDir, { recursive: true });
  fs.writeFileSync(
    getConfigPath(userDataDir),
    JSON.stringify({ repoDir: resolved }, null, 2),
    'utf8',
  );
  return { ok: true, repoDir: resolved };
}

function buildShellEnv(): NodeJS.ProcessEnv {
  const home = os.homedir();
  const extraPaths: string[] = [
    '/opt/homebrew/bin',
    '/opt/homebrew/sbin',
    '/usr/local/bin',
    '/usr/bin',
    '/bin',
    path.join(home, '.volta/bin'),
    path.join(home, '.fnm/current/bin'),
  ];

  const nvmVersionsDir = path.join(home, '.nvm/versions/node');
  try {
    if (fs.existsSync(nvmVersionsDir)) {
      const versions = fs
        .readdirSync(nvmVersionsDir)
        .filter((v) => !v.startsWith('.'))
        .sort()
        .reverse();
      for (const ver of versions) {
        extraPaths.push(path.join(nvmVersionsDir, ver, 'bin'));
      }
    }
  } catch {
    /* ignore nvm probe failures */
  }

  const existing = (process.env.PATH ?? '').split(path.delimiter).filter(Boolean);
  const merged = Array.from(new Set([...extraPaths, ...existing]));

  return {
    ...process.env,
    PATH: merged.join(path.delimiter),
  };
}

function runCommand(
  cmd: string,
  args: string[],
  cwd: string,
  onLine?: (line: string) => void,
): Promise<{ code: number; stdout: string; stderr: string }> {
  return new Promise((resolve) => {
    const child = spawn(cmd, args, {
      cwd,
      env: buildShellEnv(),
      shell: false,
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    let stdout = '';
    let stderr = '';
    let outBuf = '';
    let errBuf = '';

    const flushLines = (chunk: string, isErr: boolean) => {
      if (isErr) {
        errBuf += chunk;
        const parts = errBuf.split(/\r?\n/);
        errBuf = parts.pop() ?? '';
        for (const p of parts) {
          const line = p.trim();
          if (line && onLine) onLine(line);
        }
      } else {
        outBuf += chunk;
        const parts = outBuf.split(/\r?\n/);
        outBuf = parts.pop() ?? '';
        for (const p of parts) {
          const line = p.trim();
          if (line && onLine) onLine(line);
        }
      }
    };

    child.stdout?.on('data', (d: Buffer) => {
      const text = d.toString('utf8');
      stdout += text;
      flushLines(text, false);
    });

    child.stderr?.on('data', (d: Buffer) => {
      const text = d.toString('utf8');
      stderr += text;
      flushLines(text, true);
    });

    child.on('error', (err) => {
      resolve({
        code: 1,
        stdout,
        stderr: stderr ? `${stderr}\n${err.message}` : err.message,
      });
    });

    child.on('close', (code) => {
      if (outBuf.trim() && onLine) onLine(outBuf.trim());
      if (errBuf.trim() && onLine) onLine(errBuf.trim());
      resolve({
        code: typeof code === 'number' ? code : 1,
        stdout,
        stderr,
      });
    });
  });
}

function readOptionalFile(filePath: string): string {
  try {
    return fs.existsSync(filePath) ? fs.readFileSync(filePath, 'utf8') : '';
  } catch {
    return '';
  }
}

export async function checkForUpdates(
  userDataDir: string,
  options?: { skipFetch?: boolean; runningCommit?: string },
): Promise<UpdateCheckResult> {
  const checkedAt = new Date().toISOString();
  const repoDir = resolveRepoDir(userDataDir);

  if (!repoDir) {
    return {
      ok: false,
      repoDir: null,
      branch: 'main',
      currentCommit: '',
      currentShortCommit: '',
      remoteCommit: '',
      remoteShortCommit: '',
      aheadCount: 0,
      behindCount: 0,
      dirty: false,
      dirtyFiles: [],
      commits: [],
      checkedAt,
      error: 'Local git repository folder not found. Select your MindFlow clone folder to enable updates.',
    };
  }

  const branchRes = await runCommand('git', ['rev-parse', '--abbrev-ref', 'HEAD'], repoDir);
  const rawBranch = branchRes.code === 0 ? branchRes.stdout.trim() : '';
  const branch = rawBranch && rawBranch !== 'HEAD' ? rawBranch : 'main';

  if (!options?.skipFetch) {
    const fetchBranchRes = await runCommand('git', ['fetch', 'origin', branch], repoDir);
    if (fetchBranchRes.code !== 0) {
      const fetchOriginRes = await runCommand('git', ['fetch', 'origin'], repoDir);
      if (fetchOriginRes.code !== 0) {
        return {
          ok: false,
          repoDir,
          branch,
          currentCommit: '',
          currentShortCommit: '',
          remoteCommit: '',
          remoteShortCommit: '',
          aheadCount: 0,
          behindCount: 0,
          dirty: false,
          dirtyFiles: [],
          commits: [],
          checkedAt,
          error:
            fetchOriginRes.stderr.trim() ||
            fetchBranchRes.stderr.trim() ||
            'Failed to fetch from origin remote.',
        };
      }
    }
  }

  const statusRes = await runCommand('git', ['status', '--porcelain'], repoDir);
  const dirtyFiles = statusRes.stdout
    .split(/\r?\n/)
    .map((l) => l.trimEnd())
    .filter((l) => l.length > 0);
  const dirty = dirtyFiles.length > 0;

  const headRes = await runCommand('git', ['rev-parse', 'HEAD'], repoDir);
  if (headRes.code !== 0) {
    return {
      ok: false,
      repoDir,
      branch,
      currentCommit: '',
      currentShortCommit: '',
      remoteCommit: '',
      remoteShortCommit: '',
      aheadCount: 0,
      behindCount: 0,
      dirty,
      dirtyFiles,
      commits: [],
      checkedAt,
      error: headRes.stderr.trim() || 'Could not resolve local HEAD commit.',
    };
  }
  const localHead = headRes.stdout.trim();

  let remoteCommit = '';
  const remoteBranchRes = await runCommand('git', ['rev-parse', '--verify', `origin/${branch}`], repoDir);
  if (remoteBranchRes.code === 0) {
    remoteCommit = remoteBranchRes.stdout.trim();
  } else {
    const remoteMainRes = await runCommand('git', ['rev-parse', '--verify', 'origin/main'], repoDir);
    if (remoteMainRes.code === 0) {
      remoteCommit = remoteMainRes.stdout.trim();
    } else {
      return {
        ok: false,
        repoDir,
        branch,
        currentCommit: localHead,
        currentShortCommit: localHead.slice(0, 7),
        remoteCommit: '',
        remoteShortCommit: '',
        aheadCount: 0,
        behindCount: 0,
        dirty,
        dirtyFiles,
        commits: [],
        checkedAt,
        error: `Could not resolve origin/${branch} or origin/main. Verify the git remote "origin".`,
      };
    }
  }

  let baseCommit = localHead;
  if (
    options?.runningCommit &&
    options.runningCommit !== 'unknown' &&
    options.runningCommit !== 'dev'
  ) {
    const existsRes = await runCommand(
      'git',
      ['cat-file', '-e', `${options.runningCommit}^{commit}`],
      repoDir,
    );
    if (existsRes.code === 0) {
      baseCommit = options.runningCommit;
    }
  }

  const countRes = await runCommand(
    'git',
    ['rev-list', '--left-right', '--count', `${baseCommit}...${remoteCommit}`],
    repoDir,
  );
  let aheadCount = 0;
  let behindCount = 0;
  if (countRes.code === 0) {
    const [leftStr, rightStr] = countRes.stdout.trim().split(/\s+/);
    aheadCount = Number.parseInt(leftStr ?? '0', 10) || 0;
    behindCount = Number.parseInt(rightStr ?? '0', 10) || 0;
  }

  const commits: UpdaterCommit[] = [];
  if (behindCount > 0) {
    const logRes = await runCommand(
      'git',
      ['log', '--format=%H%x1f%h%x1f%cI%x1f%an%x1f%s', `${baseCommit}..${remoteCommit}`, '-n', '30'],
      repoDir,
    );
    if (logRes.code === 0) {
      for (const row of logRes.stdout.split(/\r?\n/)) {
        if (!row.trim()) continue;
        const [hash = '', shortHash = '', date = '', author = '', subject = ''] = row.split('\x1f');
        if (hash) {
          commits.push({
            hash,
            shortHash: shortHash || hash.slice(0, 7),
            date,
            author,
            subject,
          });
        }
      }
    }
  }

  return {
    ok: true,
    repoDir,
    branch,
    currentCommit: baseCommit,
    currentShortCommit: baseCommit.slice(0, 7),
    remoteCommit,
    remoteShortCommit: remoteCommit.slice(0, 7),
    aheadCount,
    behindCount,
    dirty,
    dirtyFiles,
    commits,
    checkedAt,
  };
}

function findPackagedMacApp(repoDir: string): string | null {
  const candidates = [
    path.join(repoDir, 'release/mac-arm64/MindFlow.app'),
    path.join(repoDir, 'release/mac/MindFlow.app'),
    path.join(repoDir, 'release/mac-x64/MindFlow.app'),
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  return null;
}

function resolveTargetMacApp(execPath?: string): string {
  if (execPath) {
    const marker = '.app/Contents/MacOS/';
    const idx = execPath.indexOf(marker);
    if (idx !== -1) {
      return execPath.slice(0, idx + 4);
    }
  }
  return '/Applications/MindFlow.app';
}

function shellQuote(value: string): string {
  return `'${value.replace(/'/g, `'\\''`)}'`;
}

export async function applyUpdate(
  userDataDir: string,
  onProgress: (evt: UpdateProgressEvent) => void,
  options?: {
    isPackaged?: boolean;
    runningCommit?: string;
    execPath?: string;
    skipMacPackage?: boolean;
    onBeforeRelaunchQuit?: () => void;
  },
): Promise<UpdateApplyResult> {
  onProgress({
    stage: 'checking',
    message: 'Checking repository and remote status...',
    percent: 5,
  });

  const check = await checkForUpdates(userDataDir, {
    runningCommit: options?.runningCommit,
  });

  if (!check.ok || !check.repoDir) {
    const errMsg = check.error ?? 'Unable to verify git repository status.';
    onProgress({ stage: 'error', message: errMsg, percent: 0 });
    return {
      ok: false,
      updated: false,
      mode: 'build-only',
      previousCommit: check.currentCommit,
      newCommit: check.currentCommit,
      requiresRelaunch: false,
      message: errMsg,
      error: errMsg,
    };
  }

  if (check.dirty) {
    const fileList = check.dirtyFiles.slice(0, 5).join(', ');
    const errMsg = `Local repository has uncommitted changes (${fileList}${check.dirtyFiles.length > 5 ? ', ...' : ''}). Commit or stash changes before updating.`;
    onProgress({ stage: 'error', message: errMsg, percent: 0 });
    return {
      ok: false,
      updated: false,
      mode: 'build-only',
      previousCommit: check.currentCommit,
      newCommit: check.currentCommit,
      requiresRelaunch: false,
      message: errMsg,
      error: errMsg,
    };
  }

  if (check.behindCount === 0) {
    onProgress({
      stage: 'done',
      message: 'MindFlow is already up to date.',
      percent: 100,
    });
    return {
      ok: true,
      updated: false,
      mode: 'up-to-date',
      previousCommit: check.currentCommit,
      newCommit: check.currentCommit,
      requiresRelaunch: false,
      message: 'MindFlow is already up to date.',
    };
  }

  const repoDir = check.repoDir;
  const npmBin = process.platform === 'win32' ? 'npm.cmd' : 'npm';

  onProgress({
    stage: 'pulling',
    message: `Pulling origin/${check.branch}...`,
    percent: 20,
  });

  const pkgBefore = readOptionalFile(path.join(repoDir, 'package.json'));
  const lockBefore = readOptionalFile(path.join(repoDir, 'package-lock.json'));

  const localHeadRes = await runCommand('git', ['rev-parse', 'HEAD'], repoDir);
  const localHead = localHeadRes.stdout.trim();

  if (localHead !== check.remoteCommit) {
    const pullRes = await runCommand(
      'git',
      ['pull', '--ff-only', 'origin', check.branch],
      repoDir,
      (line) =>
        onProgress({
          stage: 'pulling',
          message: `Pulling origin/${check.branch}...`,
          logLine: line,
          percent: 28,
        }),
    );

    if (pullRes.code !== 0) {
      const errMsg = pullRes.stderr.trim() || pullRes.stdout.trim() || 'git pull --ff-only failed.';
      onProgress({ stage: 'error', message: errMsg, logLine: errMsg, percent: 0 });
      return {
        ok: false,
        updated: false,
        mode: 'build-only',
        previousCommit: check.currentCommit,
        newCommit: check.currentCommit,
        requiresRelaunch: false,
        message: errMsg,
        error: errMsg,
      };
    }
  }

  const pkgAfter = readOptionalFile(path.join(repoDir, 'package.json'));
  const lockAfter = readOptionalFile(path.join(repoDir, 'package-lock.json'));
  const depsChanged = pkgBefore !== pkgAfter || lockBefore !== lockAfter;
  const needsNodeModules =
    process.env.MINDFLOW_SKIP_BUILD !== '1' &&
    fs.existsSync(path.join(repoDir, 'package.json')) &&
    !fs.existsSync(path.join(repoDir, 'node_modules'));

  if (depsChanged || needsNodeModules) {
    onProgress({
      stage: 'installing',
      message: 'Installing updated dependencies...',
      percent: 40,
    });
    const installRes = await runCommand(npmBin, ['install'], repoDir, (line) =>
      onProgress({
        stage: 'installing',
        message: 'Installing updated dependencies...',
        logLine: line,
        percent: 50,
      }),
    );
    if (installRes.code !== 0) {
      const errMsg = installRes.stderr.trim() || installRes.stdout.trim() || 'npm install failed.';
      onProgress({ stage: 'error', message: errMsg, logLine: errMsg, percent: 0 });
      return {
        ok: false,
        updated: false,
        mode: 'build-only',
        previousCommit: check.currentCommit,
        newCommit: check.currentCommit,
        requiresRelaunch: false,
        message: errMsg,
        error: errMsg,
      };
    }
  }

  const newHeadRes = await runCommand('git', ['rev-parse', 'HEAD'], repoDir);
  const newCommit = newHeadRes.code === 0 ? newHeadRes.stdout.trim() : check.remoteCommit;

  const shouldPackageMac =
    process.platform === 'darwin' &&
    !options?.skipMacPackage &&
    process.env.MINDFLOW_SKIP_MAC_PACKAGE !== '1';

  if (shouldPackageMac) {
    onProgress({
      stage: 'packaging',
      message: 'Building macOS MindFlow.app bundle...',
      percent: 65,
    });
    const pkgRes = await runCommand(npmBin, ['run', 'package:mac'], repoDir, (line) =>
      onProgress({
        stage: 'packaging',
        message: 'Building macOS MindFlow.app bundle...',
        logLine: line,
        percent: 78,
      }),
    );
    if (pkgRes.code !== 0) {
      const errMsg = pkgRes.stderr.trim() || pkgRes.stdout.trim() || 'npm run package:mac failed.';
      onProgress({ stage: 'error', message: errMsg, logLine: errMsg, percent: 0 });
      return {
        ok: false,
        updated: false,
        mode: 'macos-app-relaunch',
        previousCommit: check.currentCommit,
        newCommit,
        requiresRelaunch: false,
        message: errMsg,
        error: errMsg,
      };
    }

    const builtApp = findPackagedMacApp(repoDir);
    if (!builtApp) {
      const errMsg = 'Packaged MindFlow.app was not found under release/mac-arm64 or release/mac.';
      onProgress({ stage: 'error', message: errMsg, percent: 0 });
      return {
        ok: false,
        updated: false,
        mode: 'macos-app-relaunch',
        previousCommit: check.currentCommit,
        newCommit,
        requiresRelaunch: false,
        message: errMsg,
        error: errMsg,
      };
    }

    const targetApp = resolveTargetMacApp(options?.execPath);
    const swapScriptPath = path.join(os.tmpdir(), `mindflow-swap-${Date.now()}.sh`);
    const scriptContent = [
      '#!/bin/bash',
      'set -e',
      `PID=${process.pid}`,
      'while kill -0 "$PID" 2>/dev/null; do sleep 0.25; done',
      `rm -rf ${shellQuote(targetApp)}`,
      `ditto ${shellQuote(builtApp)} ${shellQuote(targetApp)}`,
      `open ${shellQuote(targetApp)}`,
      `rm -f ${shellQuote(swapScriptPath)}`,
      '',
    ].join('\n');

    fs.writeFileSync(swapScriptPath, scriptContent, 'utf8');
    fs.chmodSync(swapScriptPath, 0o755);

    onProgress({
      stage: 'installing-app',
      message: `Swapping ${path.basename(targetApp)} and relaunching...`,
      percent: 90,
    });

    const swapProc = spawn('bash', [swapScriptPath], {
      detached: true,
      stdio: 'ignore',
    });
    swapProc.unref();

    onProgress({
      stage: 'done',
      message: 'Update packaged. MindFlow will relaunch automatically.',
      percent: 100,
    });

    if (options?.onBeforeRelaunchQuit) {
      setTimeout(() => {
        options.onBeforeRelaunchQuit?.();
      }, 600);
    }

    return {
      ok: true,
      updated: true,
      mode: 'macos-app-relaunch',
      previousCommit: check.currentCommit,
      newCommit,
      requiresRelaunch: true,
      message: `Updated to ${newCommit.slice(0, 7)}. MindFlow will relaunch cleanly.`,
    };
  }

  if (
    process.env.MINDFLOW_SKIP_BUILD !== '1' &&
    fs.existsSync(path.join(repoDir, 'package.json')) &&
    fs.existsSync(path.join(repoDir, 'node_modules'))
  ) {
    onProgress({
      stage: 'building',
      message: 'Rebuilding MindFlow application...',
      percent: 70,
    });
    const buildRes = await runCommand(npmBin, ['run', 'build'], repoDir, (line) =>
      onProgress({
        stage: 'building',
        message: 'Rebuilding MindFlow application...',
        logLine: line,
        percent: 82,
      }),
    );
    if (buildRes.code !== 0) {
      const errMsg = buildRes.stderr.trim() || buildRes.stdout.trim() || 'npm run build failed.';
      onProgress({ stage: 'error', message: errMsg, logLine: errMsg, percent: 0 });
      return {
        ok: false,
        updated: false,
        mode: 'build-only',
        previousCommit: check.currentCommit,
        newCommit,
        requiresRelaunch: false,
        message: errMsg,
        error: errMsg,
      };
    }
  }

  onProgress({
    stage: 'done',
    message: `Updated cleanly to ${newCommit.slice(0, 7)}.`,
    percent: 100,
  });

  return {
    ok: true,
    updated: true,
    mode: 'build-only',
    previousCommit: check.currentCommit,
    newCommit,
    requiresRelaunch: true,
    message: `Updated to ${newCommit.slice(0, 7)}. Relaunch MindFlow to load the new build.`,
  };
}
