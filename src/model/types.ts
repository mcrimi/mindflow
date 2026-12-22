export type LayoutMode =
  | 'horizontal-balanced'
  | 'horizontal-right'
  | 'horizontal-left'
  | 'vertical-down';

export type BranchStyle = 'organic' | 'orthogonal' | 'straight';

export type CanvasBackground = 'blank' | 'dots' | 'ruled' | 'grid';

export type NodeShape = 'rounded' | 'pill' | 'underline' | 'rectangle' | 'diamond';

export type StrokeStyle = 'solid' | 'dashed' | 'dotted';

export type FontWeight = 'normal' | 'medium' | 'semibold' | 'bold';

export type Side = 'left' | 'right';

export type FontPreset =
  | 'literata'
  | 'garamond'
  | 'charter'
  | 'source-sans'
  | 'ibm-mono'
  | 'editorial-pair'
  | 'baskerville'
  | 'typewriter'
  | 'handwritten';

export type MapStyleSkin = 'cards' | 'underline' | 'tinted-pills' | 'wireframe';

export type SpacingDensity = 'compact' | 'balanced' | 'airy';

export type CheckboxStyle = 'square' | 'circle' | 'diamond' | 'radial';

export type TaskMode = 'simple' | 'workflow';

export type TaskStatus = 'todo' | 'in-progress' | 'done' | 'cancelled';

export type ProgressStyle = 'ring' | 'pie' | 'pill' | 'bar';

export type MotionMode = 'snappy' | 'expressive' | 'reduced';

export type EInkRefreshMode = 'frequent' | 'subtle' | 'off';

export type EInkTextScale = 'small' | 'medium' | 'large';

export interface EInkSettings {
  refreshMode: EInkRefreshMode;
  ghosting: boolean;
  paperGrain: boolean;
  editorialAccent: boolean;
  textScale: EInkTextScale;
}

export type MapStylePresetId =
  | 'editorial-plates'
  | 'ruled-manuscript'
  | 'carta-minimal'
  | 'architect-mono'
  | 'night-folio';

export interface MapStylePreset {
  id: MapStylePresetId;
  name: string;
  subtitle: string;
  themeId: string;
  fontPreset: FontPreset;
  mapSkin: MapStyleSkin;
  canvasBackground: CanvasBackground;
  branchStyle: BranchStyle;
  density: SpacingDensity;
  editorialAccent: boolean;
}

export type StyleApplyScope = 'branch' | 'same-level' | 'whole-map';

export interface PendingStyleChange {
  id: string;
  sourceNodeId: string;
  sourceDepth: number;
  label: string;
  stylePatch: Partial<NodeStyle>;
  clearedAll?: boolean;
}

export interface TaskOptions {
  checkboxStyle?: CheckboxStyle;
  taskMode?: TaskMode;
  progressStyle?: ProgressStyle;
  autoCompleteParent?: boolean;
  strikethroughCompleted?: boolean;
  dimCompleted?: boolean;
}

export interface FontPresetDefinition {
  id: FontPreset;
  name: string;
  subtitle: string;
  rootFont: string;
  nodeFont: string;
}

export interface NodeStyle {
  shape?: NodeShape;
  fillColor?: string;
  textColor?: string;
  borderColor?: string;
  branchColor?: string;
  branchStroke?: StrokeStyle;
  fontPreset?: FontPreset;
  fontSize?: number;
  fontWeight?: FontWeight;
  width?: number;
  textAlign?: 'left' | 'center' | 'right';
}

export interface NodeTask {
  enabled: boolean;
  completed: boolean;
  status?: TaskStatus;
}

export interface NodeImage {
  src: string;
  width: number;
  height?: number;
  alt?: string;
}

export interface MindNode {
  id: string;
  parentId: string | null;
  children: string[];
  side?: Side;
  title: string;
  notes?: string;
  folded?: boolean;
  task?: NodeTask;
  tagIds: string[];
  sticker?: string;
  image?: NodeImage;
  style?: NodeStyle;
  manualOffset?: { dx: number; dy: number };
  position?: { x: number; y: number };
  createdAt: string;
  updatedAt: string;
  metadata?: Record<string, unknown>;
}

export interface CrossConnection {
  id: string;
  fromId: string;
  toId: string;
  label?: string;
  color?: string;
  strokeStyle?: StrokeStyle;
  arrowHead?: 'end' | 'both' | 'none';
  controlOffset?: { dx: number; dy: number };
}

export interface VisualTag {
  id: string;
  name: string;
  color: string;
}

export interface ViewportState {
  x: number;
  y: number;
  zoom: number;
}

export interface MindDocument {
  version: 1;
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  themeId: string;
  fontPreset?: FontPreset;
  mapSkin?: MapStyleSkin;
  density?: SpacingDensity;
  taskOptions?: TaskOptions;
  defaultLayout: LayoutMode;
  branchStyle: BranchStyle;
  canvasBackground: CanvasBackground;
  smartLayout?: boolean;
  roots: string[];
  nodes: Record<string, MindNode>;
  connections: Record<string, CrossConnection>;
  tags: Record<string, VisualTag>;
  viewport?: ViewportState;
  metadata?: Record<string, unknown>;
}

export interface ThemeDefinition {
  id: string;
  name: string;
  mode: 'dark' | 'light';
  canvasBg: string;
  surfaceBg: string;
  surfaceElevated: string;
  borderSubtle: string;
  borderStrong: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  accent: string;
  editorialAccent?: string;
  flashColor?: string;
  rootFill: string;
  rootText: string;
  rootBorder: string;
  nodeFill: string;
  nodeText: string;
  nodeBorder: string;
  branchPalette: string[];
  connectionColor: string;
}

export interface TaskProgress {
  total: number;
  completed: number;
}
