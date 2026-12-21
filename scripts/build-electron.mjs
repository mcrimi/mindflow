import esbuild from 'esbuild';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

function safeGit(cmd) {
  try {
    return execSync(cmd, { cwd: process.cwd(), stdio: ['ignore', 'pipe', 'ignore'] })
      .toString('utf8')
      .trim();
  } catch {
    return '';
  }
}

let pkgVersion = '1.0.0';
try {
  const pkg = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'package.json'), 'utf8'));
  if (typeof pkg.version === 'string' && pkg.version) {
    pkgVersion = pkg.version;
  }
} catch {
  /* fallback version */
}

const buildInfo = {
  version: pkgVersion,
  commit: safeGit('git rev-parse HEAD') || 'unknown',
  shortCommit: safeGit('git rev-parse --short HEAD') || 'unknown',
  branch: safeGit('git rev-parse --abbrev-ref HEAD') || 'main',
  builtAt: new Date().toISOString(),
  defaultRepoDir: process.cwd(),
};

const outDir = path.resolve(process.cwd(), 'dist-electron');
fs.mkdirSync(outDir, { recursive: true });

await esbuild.build({
  entryPoints: [
    path.resolve(process.cwd(), 'electron/main.ts'),
    path.resolve(process.cwd(), 'electron/preload.ts'),
  ],
  outdir: outDir,
  bundle: true,
  platform: 'node',
  target: 'node20',
  format: 'cjs',
  external: ['electron', 'esbuild'],
  define: {
    __MINDFLOW_BUILD_INFO__: JSON.stringify(buildInfo),
  },
  sourcemap: false,
  logLevel: 'info',
});
