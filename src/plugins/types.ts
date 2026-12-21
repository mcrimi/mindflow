import {
  LayoutMode,
  MindDocument,
  MindNode,
  ThemeDefinition,
} from '../model/types';

export type ToastTone = 'info' | 'success' | 'warning' | 'error';

export interface PluginContext {
  getDocument: () => MindDocument;
  getSelectedNodeIds: () => string[];
  mutateDocument: (fn: (doc: MindDocument) => MindDocument) => void;
  addChild: (parentId: string, partial?: Partial<MindNode>) => string;
  updateNode: (nodeId: string, patch: Partial<MindNode>) => void;
  selectNodes: (nodeIds: string[]) => void;
  setTheme: (themeId: string) => void;
  setLayout: (layout: LayoutMode) => void;
  notify: (message: string, tone?: ToastTone) => void;
}

export interface PluginCommand {
  id: string;
  title: string;
  category?: string;
  shortcut?: string;
  keywords?: string[];
  run: (ctx: PluginContext) => void | Promise<void>;
}

export interface PluginNodeAction {
  id: string;
  label: string;
  icon?: string;
  when?: (node: MindNode, doc: MindDocument) => boolean;
  run: (nodeIds: string[], ctx: PluginContext) => void | Promise<void>;
}

export interface PluginExporter {
  id: string;
  label: string;
  extension: string;
  mimeType?: string;
  exportDocument: (doc: MindDocument) => string | Uint8Array;
}

export interface PluginImporter {
  id: string;
  label: string;
  extensions: string[];
  importDocument: (content: string, filename: string) => MindDocument;
}

export interface PluginKeybinding {
  id: string;
  keys: string;
  description?: string;
  run: (ctx: PluginContext) => void | Promise<void>;
}

export interface NodeBadge {
  text: string;
  color?: string;
  background?: string;
  tooltip?: string;
}

export interface PluginNodeDecorator {
  id: string;
  renderBadge: (node: MindNode, doc: MindDocument) => NodeBadge | null;
}

export interface PluginEventMap {
  'document:change': (doc: MindDocument) => void;
  'node:create': (node: MindNode, doc: MindDocument) => void;
  'node:update': (node: MindNode, doc: MindDocument) => void;
  'node:delete': (nodeIds: string[], doc: MindDocument) => void;
  'selection:change': (nodeIds: string[], doc: MindDocument) => void;
}

export interface MindFlowPluginAPI {
  pluginId: string;
  registerCommand: (command: PluginCommand) => () => void;
  registerNodeAction: (action: PluginNodeAction) => () => void;
  registerExporter: (exporter: PluginExporter) => () => void;
  registerImporter: (importer: PluginImporter) => () => void;
  registerTheme: (theme: ThemeDefinition) => () => void;
  registerKeybinding: (binding: PluginKeybinding) => () => void;
  registerNodeDecorator: (decorator: PluginNodeDecorator) => () => void;
  on: <K extends keyof PluginEventMap>(event: K, handler: PluginEventMap[K]) => () => void;
  getContext: () => PluginContext;
}

export interface MindFlowPlugin {
  id: string;
  name: string;
  version: string;
  description?: string;
  author?: string;
  setup: (api: MindFlowPluginAPI) => void | (() => void);
}

export interface RegisteredPluginSummary {
  id: string;
  name: string;
  version: string;
  description?: string;
  author?: string;
  source: 'builtin' | 'disk';
  filePath?: string;
  enabled: boolean;
  error?: string;
}
