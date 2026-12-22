import {
  CanvasBackground,
  EInkSettings,
  FontPreset,
  FontPresetDefinition,
  InkTone,
  MindDocument,
  MindNode,
  TaskOptions,
  ThemeDefinition,
} from './types';

export const DEFAULT_TASK_OPTIONS: Required<TaskOptions> = {
  checkboxStyle: 'square',
  taskMode: 'simple',
  progressStyle: 'ring',
  autoCompleteParent: false,
  strikethroughCompleted: true,
  dimCompleted: true,
};

export const DEFAULT_EINK_SETTINGS: EInkSettings = {
  refreshMode: 'subtle',
  ghosting: true,
  paperGrain: true,
  editorialAccent: true,
  textScale: 'medium',
};

export const FONT_PRESETS: FontPresetDefinition[] = [
  {
    id: 'literata',
    name: 'Literata',
    subtitle: 'E-reader book serif',
    rootFont: "'Literata', 'Iowan Old Style', Georgia, serif",
    nodeFont: "'Literata', 'Iowan Old Style', Georgia, serif",
  },
  {
    id: 'garamond',
    name: 'EB Garamond',
    subtitle: 'Classic literary press',
    rootFont: "'EB Garamond', Garamond, 'Iowan Old Style', Georgia, serif",
    nodeFont: "'EB Garamond', Garamond, 'Iowan Old Style', Georgia, serif",
  },
  {
    id: 'charter',
    name: 'Charter',
    subtitle: 'Native macOS e-ink serif',
    rootFont: "Charter, 'Bitstream Charter', 'Literata', Georgia, serif",
    nodeFont: "Charter, 'Bitstream Charter', 'Literata', Georgia, serif",
  },
  {
    id: 'source-sans',
    name: 'Source Sans',
    subtitle: 'Editorial humanist sans',
    rootFont: "'Source Sans 3', -apple-system, 'Helvetica Neue', Arial, sans-serif",
    nodeFont: "'Source Sans 3', -apple-system, 'Helvetica Neue', Arial, sans-serif",
  },
  {
    id: 'ibm-mono',
    name: 'IBM Plex Mono',
    subtitle: 'Technical notebook mono',
    rootFont: "'IBM Plex Mono', ui-monospace, 'SF Mono', Menlo, monospace",
    nodeFont: "'IBM Plex Mono', ui-monospace, 'SF Mono', Menlo, monospace",
  },
  {
    id: 'editorial-pair',
    name: 'Literata · Sans',
    subtitle: 'Serif root · Sans branches',
    rootFont: "'Literata', 'Iowan Old Style', Georgia, serif",
    nodeFont: "'Source Sans 3', -apple-system, 'Helvetica Neue', sans-serif",
  },
  {
    id: 'baskerville',
    name: 'Baskerville',
    subtitle: 'High-contrast print serif',
    rootFont: "Baskerville, 'EB Garamond', Georgia, serif",
    nodeFont: "Baskerville, 'EB Garamond', Georgia, serif",
  },
  {
    id: 'typewriter',
    name: 'Typewriter',
    subtitle: 'Manuscript & margin notes',
    rootFont: "'American Typewriter', 'IBM Plex Mono', 'Courier New', monospace",
    nodeFont: "'American Typewriter', 'IBM Plex Mono', 'Courier New', monospace",
  },
  {
    id: 'handwritten',
    name: 'Noteworthy',
    subtitle: 'Hand-lettered notebook',
    rootFont: "'Noteworthy', 'Bradley Hand', 'Segoe Print', cursive",
    nodeFont: "'Noteworthy', 'Bradley Hand', 'Segoe Print', cursive",
  },
];

const LEGACY_FONT_MAP: Record<string, FontPreset> = {
  system: 'source-sans',
  geometric: 'source-sans',
  condensed: 'source-sans',
  humanist: 'source-sans',
  optima: 'source-sans',
  rounded: 'source-sans',
  editorial: 'literata',
  'didot-pair': 'garamond',
  slab: 'charter',
  mono: 'ibm-mono',
};

export function normalizeFontPreset(fontPreset?: string): FontPreset {
  if (!fontPreset) return 'literata';
  if (FONT_PRESETS.some((f) => f.id === fontPreset)) return fontPreset as FontPreset;
  return LEGACY_FONT_MAP[fontPreset] ?? 'literata';
}

export function getFontPresetById(fontPreset?: FontPreset | string): FontPresetDefinition {
  const normalized = normalizeFontPreset(fontPreset);
  return FONT_PRESETS.find((f) => f.id === normalized) ?? FONT_PRESETS[0];
}

export function normalizeCanvasBackground(bg?: string): CanvasBackground {
  if (bg === 'blank' || bg === 'dots' || bg === 'ruled' || bg === 'grid') return bg;
  if (bg === 'cosmos') return 'dots';
  return 'blank';
}

/**
 * Three authentic E-Ink paper surfaces faithfully drawn from marianocrimi.com:
 * Warm Paper (#ECEBE6), Carta Grey (#E2E2DF), and Night E-Ink (#161615).
 */
export const BUILTIN_THEMES: ThemeDefinition[] = [
  {
    id: 'eink-warm',
    name: 'Warm Paper',
    mode: 'light',
    canvasBg: '#ECEBE6',
    surfaceBg: '#ECEBE6',
    surfaceElevated: '#E3E2DC',
    borderSubtle: '#C4C3BC',
    borderStrong: '#1B1B19',
    textPrimary: '#1B1B19',
    textSecondary: '#5E5D58',
    textMuted: '#78766F',
    accent: '#1B1B19',
    editorialAccent: '#B22820',
    flashColor: '#2A2A27',
    rootFill: '#1B1B19',
    rootText: '#ECEBE6',
    rootBorder: '#1B1B19',
    nodeFill: '#ECEBE6',
    nodeText: '#1B1B19',
    nodeBorder: '#1B1B19',
    branchPalette: [
      '#1B1B19',
      '#3A3935',
      '#1B1B19',
      '#54534E',
      '#2B2A27',
      '#474642',
      '#1B1B19',
      '#61605A',
    ],
    connectionColor: '#5E5D58',
  },
  {
    id: 'eink-grey',
    name: 'Grey Carta',
    mode: 'light',
    canvasBg: '#E2E2DF',
    surfaceBg: '#E2E2DF',
    surfaceElevated: '#D8D8D4',
    borderSubtle: '#BEBEBA',
    borderStrong: '#1B1B19',
    textPrimary: '#1B1B19',
    textSecondary: '#5A5A56',
    textMuted: '#72726D',
    accent: '#1B1B19',
    editorialAccent: '#AD2620',
    flashColor: '#2A2A27',
    rootFill: '#1B1B19',
    rootText: '#E2E2DF',
    rootBorder: '#1B1B19',
    nodeFill: '#E2E2DF',
    nodeText: '#1B1B19',
    nodeBorder: '#1B1B19',
    branchPalette: [
      '#1B1B19',
      '#3D3D3A',
      '#1B1B19',
      '#555551',
      '#2C2C29',
      '#484844',
      '#1B1B19',
      '#60605B',
    ],
    connectionColor: '#5A5A56',
  },
  {
    id: 'eink-night',
    name: 'Night E-Ink',
    mode: 'dark',
    canvasBg: '#161615',
    surfaceBg: '#161615',
    surfaceElevated: '#20201E',
    borderSubtle: '#3B3A37',
    borderStrong: '#E4E2DB',
    textPrimary: '#E4E2DB',
    textSecondary: '#9B9992',
    textMuted: '#7C7A74',
    accent: '#E4E2DB',
    editorialAccent: '#D9483B',
    flashColor: '#D9D7D0',
    rootFill: '#E4E2DB',
    rootText: '#161615',
    rootBorder: '#E4E2DB',
    nodeFill: '#161615',
    nodeText: '#E4E2DB',
    nodeBorder: '#E4E2DB',
    branchPalette: [
      '#E4E2DB',
      '#BEBDB6',
      '#E4E2DB',
      '#9B9992',
      '#D1CFC8',
      '#ABA9A2',
      '#E4E2DB',
      '#898780',
    ],
    connectionColor: '#9B9992',
  },
];

const LEGACY_THEME_MAP: Record<string, string> = {
  paper: 'eink-warm',
  parchment: 'eink-warm',
  alabaster: 'eink-grey',
  sage: 'eink-warm',
  blueprint: 'eink-grey',
  monochrome: 'eink-night',
  obsidian: 'eink-night',
  starlight: 'eink-night',
  eclipse: 'eink-night',
  supernova: 'eink-night',
  graphite: 'eink-night',
  abyss: 'eink-night',
  espresso: 'eink-night',
  nordic: 'eink-night',
  botanical: 'eink-night',
};

export function normalizeThemeId(themeId?: string, extraThemes: ThemeDefinition[] = []): string {
  if (!themeId) return 'eink-warm';
  if (BUILTIN_THEMES.some((t) => t.id === themeId)) return themeId;
  if (extraThemes.some((t) => t.id === themeId)) return themeId;
  return LEGACY_THEME_MAP[themeId] ?? 'eink-warm';
}

export function resolveInkToneColor(
  tone: InkTone,
  theme: ThemeDefinition,
  editorialAccent = true,
): string {
  switch (tone) {
    case 'ink':
      return theme.textPrimary;
    case 'graphite':
      return theme.textSecondary;
    case 'light':
      return theme.borderSubtle;
    case 'red':
      if (!editorialAccent) return theme.textPrimary;
      return theme.editorialAccent ?? (theme.mode === 'dark' ? '#D9483B' : '#B22820');
  }
}

export const STICKER_PRESETS = [
  '§',
  '¶',
  '†',
  '※',
  '★',
  '◆',
  '▲',
  '●',
  '✓',
  '!',
  '?',
  '⌘',
];

export const SWATCH_PALETTE = [
  '#1B1B19',
  '#454440',
  '#6E6D67',
  '#9A9992',
  '#B22820',
  '#D9483B',
  '#E4E2DB',
  '#ECEBE6',
];

let idCounter = 0;

export function createId(prefix = 'id'): string {
  idCounter += 1;
  const rand = Math.random().toString(36).slice(2, 7);
  return `${prefix}_${Date.now().toString(36)}_${idCounter.toString(36)}${rand}`;
}

export function getThemeById(
  themeId: string,
  extraThemes: ThemeDefinition[] = [],
): ThemeDefinition {
  const all = [...BUILTIN_THEMES, ...extraThemes];
  const direct = all.find((t) => t.id === themeId);
  if (direct) return direct;
  const mappedId = LEGACY_THEME_MAP[themeId];
  if (mappedId) {
    const mapped = all.find((t) => t.id === mappedId);
    if (mapped) return mapped;
  }
  return BUILTIN_THEMES[0];
}

export function createNodeRecord(
  title: string,
  parentId: string | null,
  overrides: Partial<MindNode> = {},
): MindNode {
  const now = new Date().toISOString();
  return {
    id: overrides.id ?? createId('node'),
    parentId,
    children: overrides.children ?? [],
    side: overrides.side,
    title,
    notes: overrides.notes,
    folded: overrides.folded,
    task: overrides.task,
    tagIds: overrides.tagIds ?? [],
    sticker: overrides.sticker,
    image: overrides.image,
    style: overrides.style,
    manualOffset: overrides.manualOffset,
    position: overrides.position,
    createdAt: overrides.createdAt ?? now,
    updatedAt: overrides.updatedAt ?? now,
    metadata: overrides.metadata,
  };
}

export function createEmptyDocument(title = 'Untitled Map'): MindDocument {
  const now = new Date().toISOString();
  const rootId = createId('root');
  const rootNode = createNodeRecord(title, null, {
    id: rootId,
    position: { x: 0, y: 0 },
  });

  return {
    version: 1,
    id: createId('doc'),
    title,
    createdAt: now,
    updatedAt: now,
    themeId: 'eink-warm',
    fontPreset: 'literata',
    mapSkin: 'cards',
    density: 'balanced',
    taskOptions: { ...DEFAULT_TASK_OPTIONS },
    defaultLayout: 'horizontal-balanced',
    branchStyle: 'organic',
    canvasBackground: 'blank',
    smartLayout: true,
    roots: [rootId],
    nodes: { [rootId]: rootNode },
    connections: {},
    tags: {},
    strokes: [],
    viewport: { x: 0, y: 0, zoom: 1 },
  };
}
