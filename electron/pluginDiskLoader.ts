import esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';

export interface DiskPluginResult {
  id: string;
  filePath: string;
  code: string;
  error?: string;
}

export function resolvePluginsDirectory(userDataPath: string): string {
  const override = process.env.MINDFLOW_PLUGINS_DIR;
  const dir = override && override.trim() ? path.resolve(override) : path.join(userDataPath, 'plugins');
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return dir;
}

const SUPPORTED_EXTS = new Set(['.ts', '.js', '.mjs', '.cjs']);

async function transpilePluginFile(filePath: string, fallbackId: string): Promise<DiskPluginResult> {
  try {
    const raw = fs.readFileSync(filePath, 'utf8');
    const ext = path.extname(filePath).toLowerCase();
    const loader = ext === '.ts' ? 'ts' : 'js';
    const result = await esbuild.transform(raw, {
      loader,
      format: 'cjs',
      target: 'es2022',
      sourcefile: filePath,
    });
    return {
      id: fallbackId,
      filePath,
      code: result.code,
    };
  } catch (err) {
    return {
      id: fallbackId,
      filePath,
      code: '',
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

export async function loadPluginsFromDisk(userDataPath: string): Promise<DiskPluginResult[]> {
  const pluginsDir = resolvePluginsDirectory(userDataPath);
  const entries = fs.readdirSync(pluginsDir, { withFileTypes: true });
  const results: DiskPluginResult[] = [];

  for (const entry of entries) {
    if (entry.name.startsWith('.')) continue;

    const fullPath = path.join(pluginsDir, entry.name);

    if (entry.isFile()) {
      if (entry.name.endsWith('.d.ts')) continue;
      const ext = path.extname(entry.name).toLowerCase();
      if (!SUPPORTED_EXTS.has(ext)) continue;
      const fallbackId = path.basename(entry.name, ext);
      results.push(await transpilePluginFile(fullPath, fallbackId));
      continue;
    }

    if (entry.isDirectory()) {
      const manifestPath = path.join(fullPath, 'plugin.json');
      let entryFile = '';
      if (fs.existsSync(manifestPath)) {
        try {
          const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as { main?: string };
          if (manifest.main) {
            entryFile = path.resolve(fullPath, manifest.main);
          }
        } catch (err) {
          results.push({
            id: entry.name,
            filePath: manifestPath,
            code: '',
            error: err instanceof Error ? err.message : 'Invalid plugin.json',
          });
          continue;
        }
      } else {
        for (const candidate of ['index.ts', 'index.js', 'index.mjs']) {
          const p = path.join(fullPath, candidate);
          if (fs.existsSync(p)) {
            entryFile = p;
            break;
          }
        }
      }

      if (entryFile && fs.existsSync(entryFile)) {
        results.push(await transpilePluginFile(entryFile, entry.name));
      }
    }
  }

  return results;
}
