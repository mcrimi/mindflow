import { getDesktopBridge, RecoverySnapshot } from '../io/platform';
import { deserializeDocument, serializeDocument } from '../io/serializer';
import { MindDocument } from '../model/types';
import { useMindStore } from '../store/useMindStore';

export const RECOVERY_STORAGE_KEY = 'mindflow.recoverySession';

let preUpdatePending = false;

export function buildRecoverySnapshot(reason: 'autosave' | 'pre-update'): RecoverySnapshot {
  const state = useMindStore.getState();
  const docWithViewport: MindDocument = {
    ...state.document,
    viewport: state.viewport,
  };
  return {
    version: 1,
    savedAt: new Date().toISOString(),
    reason,
    filePath: state.filePath,
    isDirty: state.isDirty,
    documentJson: serializeDocument(docWithViewport),
  };
}

function writeLocalRecovery(snapshot: RecoverySnapshot): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(RECOVERY_STORAGE_KEY, JSON.stringify(snapshot));
    }
  } catch {
    // ignore storage quota errors
  }
}

function readLocalRecovery(): RecoverySnapshot | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(RECOVERY_STORAGE_KEY);
    if (!raw) return null;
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

function clearLocalRecovery(): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(RECOVERY_STORAGE_KEY);
    }
  } catch {
    // ignore
  }
}

export async function flushRecoverySnapshot(
  reason: 'autosave' | 'pre-update',
): Promise<boolean> {
  const effectiveReason: 'autosave' | 'pre-update' =
    reason === 'pre-update' || preUpdatePending ? 'pre-update' : 'autosave';
  if (reason === 'pre-update') {
    preUpdatePending = true;
  }
  const snapshot = buildRecoverySnapshot(effectiveReason);
  if (effectiveReason === 'autosave' && !snapshot.isDirty) {
    return false;
  }
  const bridge = getDesktopBridge();
  if (bridge?.recovery) {
    try {
      await bridge.recovery.save(snapshot);
      return true;
    } catch {
      // fall through to localStorage backup
    }
  }
  writeLocalRecovery(snapshot);
  return true;
}

export function flushRecoverySnapshotOnUnload(): void {
  const state = useMindStore.getState();
  if (!state.isDirty && !preUpdatePending) return;
  const snapshot = buildRecoverySnapshot(preUpdatePending ? 'pre-update' : 'autosave');
  const bridge = getDesktopBridge();
  if (bridge?.recovery) {
    void bridge.recovery.save(snapshot).catch(() => {});
  } else {
    writeLocalRecovery(snapshot);
  }
}

export async function clearRecoveryState(): Promise<void> {
  preUpdatePending = false;
  clearLocalRecovery();
  const bridge = getDesktopBridge();
  if (bridge?.recovery) {
    try {
      await bridge.recovery.clear();
    } catch {
      // ignore
    }
  }
}

export async function restoreRecoveryOnStartup(): Promise<{
  restored: boolean;
  reason?: 'autosave' | 'pre-update';
  title?: string;
}> {
  const bridge = getDesktopBridge();
  let snap: RecoverySnapshot | null = null;
  if (bridge?.recovery) {
    try {
      snap = await bridge.recovery.load();
    } catch {
      snap = null;
    }
  }
  if (!snap) {
    snap = readLocalRecovery();
  }
  if (!snap) return { restored: false };
  if (snap.reason !== 'pre-update' && !snap.isDirty) {
    return { restored: false };
  }

  let doc: MindDocument;
  try {
    doc = deserializeDocument(snap.documentJson);
  } catch {
    await clearRecoveryState();
    return { restored: false };
  }

  const store = useMindStore.getState();
  store.setDocument(doc, {
    filePath: snap.filePath,
    resetHistory: true,
    dirty: snap.isDirty,
  });

  if (snap.reason === 'pre-update') {
    if (snap.isDirty) {
      // Keep the draft protected as an ongoing autosave until the user explicitly saves
      const downgraded: RecoverySnapshot = { ...snap, reason: 'autosave' };
      if (bridge?.recovery) {
        void bridge.recovery.save(downgraded).catch(() => {});
      } else {
        writeLocalRecovery(downgraded);
      }
      store.pushToast(
        `Restored unsaved changes to "${doc.title}" from before update`,
        'success',
      );
    } else {
      await clearRecoveryState();
      store.pushToast(`Reopened "${doc.title}" from before update`, 'info');
    }
  } else {
    store.pushToast(`Recovered unsaved draft "${doc.title}"`, 'info');
  }

  return { restored: true, reason: snap.reason, title: doc.title };
}
