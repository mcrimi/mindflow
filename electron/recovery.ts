import fs from 'node:fs';
import path from 'node:path';

export interface RecoverySnapshot {
  version: 1;
  savedAt: string;
  reason: 'autosave' | 'pre-update';
  filePath: string | null;
  isDirty: boolean;
  documentJson: string;
}

export const RECOVERY_FILENAME = 'recovery-session.json';

export function getRecoveryFilePath(userDataDir: string): string {
  return path.join(userDataDir, RECOVERY_FILENAME);
}

export function saveRecoverySnapshot(
  userDataDir: string,
  snapshot: RecoverySnapshot,
): { ok: boolean; path: string } {
  const filePath = getRecoveryFilePath(userDataDir);
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tmpPath = `${filePath}.${process.pid}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(snapshot, null, 2) + '\n', 'utf8');
  fs.renameSync(tmpPath, filePath);
  return { ok: true, path: filePath };
}

export function loadRecoverySnapshot(userDataDir: string): RecoverySnapshot | null {
  const filePath = getRecoveryFilePath(userDataDir);
  if (!fs.existsSync(filePath)) return null;
  try {
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw) as Partial<RecoverySnapshot>;
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      parsed.version !== 1 ||
      typeof parsed.documentJson !== 'string' ||
      (parsed.reason !== 'autosave' && parsed.reason !== 'pre-update')
    ) {
      return null;
    }
    return {
      version: 1,
      savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : new Date().toISOString(),
      reason: parsed.reason,
      filePath: typeof parsed.filePath === 'string' ? parsed.filePath : null,
      isDirty: Boolean(parsed.isDirty),
      documentJson: parsed.documentJson,
    };
  } catch {
    return null;
  }
}

export function clearRecoverySnapshot(userDataDir: string): { ok: boolean } {
  const filePath = getRecoveryFilePath(userDataDir);
  try {
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  } catch {
    // ignore cleanup races
  }
  return { ok: true };
}
