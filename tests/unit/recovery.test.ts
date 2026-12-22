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

  it('provides Warm, Grey, and Night E-Ink paper themes, high-contrast ink, and curated e-reader fonts', () => {
    const warm = BUILTIN_THEMES.find((t) => t.id === 'eink-warm');
    const grey = BUILTIN_THEMES.find((t) => t.id === 'eink-grey');
    const night = BUILTIN_THEMES.find((t) => t.id === 'eink-night');
    expect(warm?.canvasBg).toBe('#ECEBE6');
    expect(grey?.canvasBg).toBe('#E2E2DF');
    expect(night?.canvasBg).toBe('#161615');
    expect(night?.mode).toBe('dark');
    expect(getContrastInk(night?.accent)).toBe('#09090B');
    expect(getContrastInk(warm?.accent)).toBe('#FFFFFF');
    expect(getContrastInk('#B22820')).toBe('#FFFFFF');

    expect(FONT_PRESETS.length).toBeGreaterThanOrEqual(9);
    const fontIds = new Set(FONT_PRESETS.map((f) => f.id));
    expect(fontIds.has('literata')).toBe(true);
    expect(fontIds.has('garamond')).toBe(true);
    expect(fontIds.has('charter')).toBe(true);
    expect(fontIds.has('source-sans')).toBe(true);
    expect(fontIds.has('ibm-mono')).toBe(true);
    expect(fontIds.has('typewriter')).toBe(true);
    expect(fontIds.has('handwritten')).toBe(true);
  });
});
