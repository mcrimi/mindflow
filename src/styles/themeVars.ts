import { CSSProperties } from 'react';
import { getFontPresetById } from '../model/defaults';
import { FontPreset, ThemeDefinition } from '../model/types';
import { getContrastInk } from '../utils/colorContrast';

export function themeToCssVariables(
  theme: ThemeDefinition,
  fontPreset?: FontPreset,
): CSSProperties {
  const fonts = getFontPresetById(fontPreset);
  return {
    '--canvas-bg': theme.canvasBg,
    '--surface-bg': theme.surfaceBg,
    '--surface-elevated': theme.surfaceElevated,
    '--border-subtle': theme.borderSubtle,
    '--border-strong': theme.borderStrong,
    '--text-primary': theme.textPrimary,
    '--text-secondary': theme.textSecondary,
    '--text-muted': theme.textMuted,
    '--accent': theme.accent,
    '--accent-contrast': getContrastInk(theme.accent),
    '--root-fill': theme.rootFill,
    '--root-text': theme.rootText,
    '--root-border': theme.rootBorder,
    '--node-fill': theme.nodeFill,
    '--node-text': theme.nodeText,
    '--node-border': theme.nodeBorder,
    '--connection-color': theme.connectionColor,
    '--font-root': fonts.rootFont,
    '--font-node': fonts.nodeFont,
    colorScheme: theme.mode,
  } as CSSProperties;
}
