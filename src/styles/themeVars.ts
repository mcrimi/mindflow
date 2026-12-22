import { CSSProperties } from 'react';
import { DEFAULT_EINK_SETTINGS, getFontPresetById } from '../model/defaults';
import { EInkSettings, FontPreset, ThemeDefinition } from '../model/types';
import { getContrastInk } from '../utils/colorContrast';

export function themeToCssVariables(
  theme: ThemeDefinition,
  fontPreset?: FontPreset,
  einkSettings: EInkSettings = DEFAULT_EINK_SETTINGS,
): CSSProperties {
  const fonts = getFontPresetById(fontPreset);
  const editorialRed = einkSettings.editorialAccent
    ? (theme.editorialAccent ?? (theme.mode === 'dark' ? '#D9483B' : '#B22820'))
    : theme.textPrimary;
  const textScale =
    einkSettings.textScale === 'small'
      ? '0.92'
      : einkSettings.textScale === 'large'
        ? '1.12'
        : '1';

  return {
    '--paper': theme.canvasBg,
    '--ink': theme.textPrimary,
    '--ink-2': theme.textSecondary,
    '--line': theme.borderSubtle,
    '--flash': theme.flashColor ?? (theme.mode === 'dark' ? '#D9D7D0' : '#2A2A27'),
    '--editorial-red': editorialRed,
    '--eink-text-scale': textScale,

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
