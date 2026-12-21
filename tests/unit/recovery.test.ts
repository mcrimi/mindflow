import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  clearRecoverySnapshot,
  getRecoveryFilePath,
  loadRecoverySnapshot,
  saveRecoverySnapshot,
} from '../../electron/recovery';
import { BUILTIN_THEMES, FONT_PRESETS, createEmptyDocument } from '../../src/model/defaults';
import { serializeDocument } from '../../src/io/serializer';
import { getContrastInk } from '../../src/utils/colorContrast';

describe('electron/recovery, Starlight B&W theme, and curated fonts', () => {
  it('saves, loads, clears recovery snapshots atomically and ignores corrupt files', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mindflow-recovery-test-'));
    try {
      expect(loadRecoverySnapshot(tmpDir)).toBeNull();

      const doc = createEmptyDocument('Unsaved Architecture');
      const snap = {
        version: 1 as const,
        savedAt: new Date().toISOString(),
        reason: 'pre-update' as const,
        filePath: '/tmp/arch.mindflow.json',
        isDirty: true,
        documentJson: serializeDocument(doc),
      };

      const saved = saveRecoverySnapshot(tmpDir, snap);
      expect(saved.ok).toBe(true);
      expect(fs.existsSync(getRecoveryFilePath(tmpDir))).toBe(true);

      const loaded = loadRecoverySnapshot(tmpDir);
      expect(loaded).toEqual(snap);

      // Corrupt JSON should fail gracefully with null
      fs.writeFileSync(getRecoveryFilePath(tmpDir), '{not-valid-json', 'utf8');
      expect(loadRecoverySnapshot(tmpDir)).toBeNull();

      clearRecoverySnapshot(tmpDir);
      expect(fs.existsSync(getRecoveryFilePath(tmpDir))).toBe(false);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('provides Starlight B&W cosmic theme, high-contrast ink, and 14 curated font presets', () => {
    const starlight = BUILTIN_THEMES.find((t) => t.id === 'starlight');
    expect(starlight).toBeDefined();
    expect(starlight?.name).toBe('Starlight B&W');
    expect(starlight?.mode).toBe('dark');
    expect(getContrastInk(starlight?.accent)).toBe('#09090B');
    expect(getContrastInk('#FFFFFF')).toBe('#09090B');
    expect(getContrastInk('#EF4444')).toBe('#FFFFFF');
    expect(getContrastInk('#5E9EFF')).toBe('#FFFFFF');

    expect(FONT_PRESETS.length).toBeGreaterThanOrEqual(14);
    const fontIds = new Set(FONT_PRESETS.map((f) => f.id));
    expect(fontIds.has('geometric')).toBe(true);
    expect(fontIds.has('condensed')).toBe(true);
    expect(fontIds.has('baskerville')).toBe(true);
    expect(fontIds.has('didot-pair')).toBe(true);
    expect(fontIds.has('typewriter')).toBe(true);
    expect(fontIds.has('handwritten')).toBe(true);
  });
});
