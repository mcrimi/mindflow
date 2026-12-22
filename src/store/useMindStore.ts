import { create } from 'zustand';
import {
  DEFAULT_EINK_SETTINGS,
  createEmptyDocument,
  createId,
  getFontPresetById,
  getMapPresetById,
  saveDefaultPresetId,
} from '../model/defaults';
import {
  addChildNode,
  addConnection,
  addRootNode,
  addSiblingNode,
  addTag,
  applyStylePatchByScope,
  applyStyleToSubtree,
  computeTaskProgress,
  cycleTaskStatus,
  deleteConnection,
  deleteNodes,
  deleteTag,
  detachNodeAsRoot,
  getDepth,
  getTaskStatus,
  reorderSibling,
  reparentNode,
  setNodesTag,
  setNodesTask,
  setTaskStatus,
  sortChildren,
  toggleFold,
  toggleNodeTag,
  toggleSubtreeTasks,
  toggleTask,
  toggleTaskCompleted,
  unifyDocumentStyles,
  updateConnection,
  updateNode,
  updateNodes,
  updateTag,
} from '../model/graph';
import { createSampleDocument } from '../model/sampleDocument';
import {
  BranchStyle,
  CanvasBackground,
  CrossConnection,
  EInkSettings,
  FontPreset,
  LayoutMode,
  MapStylePresetId,
  MapStyleSkin,
  MindDocument,
  MindNode,
  MotionMode,
  NodeShape,
  NodeStyle,
  PendingStyleChange,
  Side,
  SpacingDensity,
  StyleApplyScope,
  TaskOptions,
  TaskStatus,
  ViewportState,
  VisualTag,
} from '../model/types';
import { pluginRegistry } from '../plugins/registry';
import { ToastTone } from '../plugins/types';
import { parseOutlineText, subtreeItemsToNodes } from '../io/markdown';
import { playMicroSound } from '../utils/sounds';
import { pasteFromClipboardData, serializeNodesForClipboard } from './clipboard';

export interface ToastItem {
  id: string;
  message: string;
  tone: ToastTone;
}

export interface MutateOptions {
  recordHistory?: boolean;
  emitType?: 'create' | 'update' | 'delete';
  affectedNodeId?: string;
}

const MAX_HISTORY = 100;

export interface MindStoreState {
  document: MindDocument;
  filePath: string | null;
  isDirty: boolean;
  recentFiles: string[];

  past: MindDocument[];
  future: MindDocument[];
  transactionStartDoc: MindDocument | null;

  selectedNodeIds: string[];
  lastVisitedChildByParent: Record<string, string>;
  selectedConnectionId: string | null;
  editingNodeId: string | null;
  editingInitialTitle: string | null;
  editingWasNewNode: boolean;
  editingSelectAll: boolean;
  connectingFromNodeId: string | null;

  viewport: ViewportState;

  focusMode: boolean;
  activeTagFilterIds: string[];
  searchQuery: string;
  searchOpen: boolean;
  searchMatchIds: string[];
  searchActiveIndex: number;

  leftSidebarOpen: boolean;
  rightInspectorOpen: boolean;
  minimapOpen: boolean;
  commandPaletteOpen: boolean;
  quickEntryOpen: boolean;
  shortcutsOpen: boolean;
  updateModalOpen: boolean;
  updateAvailableCount: number;
  notePopoverNodeId: string | null;
  einkSettingsOpen: boolean;
  pendingStyleChange: PendingStyleChange | null;
  toasts: ToastItem[];

  motionMode: MotionMode;
  soundEnabled: boolean;

  // E-Ink display settings & refresh physics
  einkSettings: EInkSettings;
  einkFlashNonce: number;
  einkGhostNonce: number;

  // Lifecycle & document mutations
  setDocument: (doc: MindDocument, options?: { filePath?: string | null; resetHistory?: boolean; dirty?: boolean }) => void;
  newDocument: (title?: string, presetId?: MapStylePresetId) => void;
  loadSampleDocument: () => void;
  setFilePath: (filePath: string | null) => void;
  markSaved: (filePath?: string | null) => void;
  addRecentFile: (filePath: string) => void;
  mutateDocument: (fn: (doc: MindDocument) => MindDocument, options?: MutateOptions) => void;

  // Undo / Redo & Transactions
  undo: () => void;
  redo: () => void;
  beginTransaction: () => void;
  commitTransaction: () => void;
  discardTransaction: () => void;

  // Node actions
  addChild: (
    parentId?: string,
    partial?: Partial<MindNode>,
    startEditing?: boolean,
    insertIndex?: number,
  ) => string;
  addSibling: (
    nodeId?: string,
    partial?: Partial<MindNode>,
    startEditing?: boolean,
    placement?: 'after' | 'before',
  ) => string;
  addRoot: (position: { x: number; y: number }, partial?: Partial<MindNode>, startEditing?: boolean) => string;
  updateNodeById: (nodeId: string, patch: Partial<MindNode>, recordHistory?: boolean) => void;
  updateNodesByIds: (
    nodeIds: string[],
    patch: Partial<MindNode>,
    options?: { recordHistory?: boolean; replaceStyle?: boolean },
  ) => void;
  applyNodeStyleToChildren: (parentId: string) => void;
  applyNodeStyleToScope: (nodeId: string, scope: StyleApplyScope) => void;
  applyPendingStyleToScope: (scope: StyleApplyScope) => void;
  dismissPendingStyleChange: () => void;
  deleteSelected: (reparentChildren?: boolean) => void;
  deleteNodeIds: (nodeIds: string[], reparentChildren?: boolean) => void;
  reparent: (nodeId: string, newParentId: string, options?: { index?: number; side?: Side }) => void;
  detachAsRoot: (nodeId: string, position: { x: number; y: number }) => void;
  reorderNode: (nodeId: string, newIndex: number) => void;
  moveSelectedSibling: (delta: -1 | 1) => void;
  flipSelectedBranchSide: (side: Side) => void;
  toggleNodeFold: (nodeId: string, forced?: boolean) => void;
  toggleNodeTask: (nodeId: string, enabled?: boolean) => void;
  toggleNodesTask: (nodeIds: string[], enabled?: boolean) => void;
  toggleNodeTaskCompleted: (nodeId: string, completed?: boolean) => void;
  cycleNodeTaskStatus: (nodeId: string) => void;
  setNodeTaskStatus: (nodeId: string, status: TaskStatus) => void;
  toggleSubtreeTasksById: (nodeId: string) => void;
  sortNodeChildren: (nodeId: string) => void;
  reorganizeLayout: () => void;

  // Cross-connections
  startConnecting: (fromNodeId?: string) => void;
  cancelConnecting: () => void;
  completeConnection: (toNodeId: string) => string | null;
  updateConnectionById: (
    connectionId: string,
    patch: Partial<CrossConnection>,
    recordHistory?: boolean,
  ) => void;
  deleteConnectionById: (connectionId: string) => void;

  // Visual tags
  createTag: (name: string, color: string) => string;
  updateTagById: (tagId: string, patch: Partial<VisualTag>) => void;
  deleteTagById: (tagId: string) => void;
  toggleTagOnNode: (nodeId: string, tagId: string) => void;
  setTagOnNodes: (nodeIds: string[], tagId: string, assigned: boolean) => void;
  toggleTagFilter: (tagId: string) => void;
  clearTagFilters: () => void;

  // Document settings & Style Consistency
  applyMapPreset: (presetId: MapStylePresetId, options?: { unifyExisting?: boolean }) => void;
  unifyMapStyles: () => void;
  setTheme: (themeId: string) => void;
  setFontPreset: (fontPreset: FontPreset) => void;
  setMapSkin: (mapSkin: MapStyleSkin) => void;
  setDensity: (density: SpacingDensity) => void;
  updateTaskOptions: (patch: Partial<TaskOptions>) => void;
  setLayout: (layout: LayoutMode) => void;
  setSmartLayout: (enabled: boolean) => void;
  setBranchStyle: (branchStyle: BranchStyle) => void;
  setCanvasBackground: (bg: CanvasBackground) => void;
  setDocumentTitle: (title: string, recordHistory?: boolean) => void;

  // E-Ink display settings & refresh
  setEInkSettingsOpen: (open: boolean) => void;
  updateEInkSettings: (patch: Partial<EInkSettings>) => void;
  triggerEInkRefresh: (kind?: 'major' | 'minor' | 'manual') => void;

  // Selection & editing
  selectNodes: (nodeIds: string[], append?: boolean) => void;
  selectConnection: (connectionId: string | null) => void;
  clearSelection: () => void;
  startEditing: (nodeId: string, initialText?: string) => void;
  updateEditingTitle: (nodeId: string, title: string) => void;
  finishEditing: () => void;
  cancelEditing: () => void;
  stopEditing: () => void;

  // Clipboard & Quick Entry
  copySelected: () => Promise<string>;
  cutSelected: () => Promise<string>;
  pasteIntoSelected: (systemText?: string) => string[];
  duplicateSelected: () => void;
  applyQuickEntry: (outlineText: string, mode: 'child' | 'new-root') => void;

  // Viewport
  setViewport: (viewport: Partial<ViewportState>) => void;
  zoomBy: (delta: number, anchorClient?: { x: number; y: number }) => void;

  // UI panels, preferences & updater
  toggleFocusMode: (forced?: boolean) => void;
  setSearchOpen: (open: boolean) => void;
  setSearchQuery: (query: string) => void;
  stepSearchMatch: (delta: 1 | -1) => void;
  toggleLeftSidebar: (forced?: boolean) => void;
  toggleRightInspector: (forced?: boolean) => void;
  toggleMinimap: (forced?: boolean) => void;
  setCommandPaletteOpen: (open: boolean) => void;
  setQuickEntryOpen: (open: boolean) => void;
  setShortcutsOpen: (open: boolean) => void;
  setUpdateModalOpen: (open: boolean) => void;
  setUpdateAvailableCount: (count: number) => void;
  setNotePopoverNodeId: (nodeId: string | null) => void;
  setMotionMode: (mode: MotionMode) => void;
  setSoundEnabled: (enabled: boolean) => void;
  pushToast: (message: string, tone?: ToastTone, fixedId?: string) => void;
  dismissToast: (id: string) => void;
}

function computeSearchMatches(doc: MindDocument, query: string): string[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const matches: string[] = [];
  for (const node of Object.values(doc.nodes)) {
    const inTitle = node.title.toLowerCase().includes(q);
    const inNotes = node.notes?.toLowerCase().includes(q) ?? false;
    const inTags = node.tagIds.some((tid) =>
      doc.tags[tid]?.name.toLowerCase().includes(q),
    );
    if (inTitle || inNotes || inTags) {
      matches.push(node.id);
    }
  }
  return matches;
}

function loadRecentFiles(): string[] {
  try {
    const raw = localStorage.getItem('mindflow.recentFiles');
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string').slice(0, 10) : [];
  } catch {
    return [];
  }
}

function loadUserPrefs(): { motionMode: MotionMode; soundEnabled: boolean } {
  try {
    const raw = localStorage.getItem('mindflow.prefs');
    if (!raw) {
      return { motionMode: 'reduced', soundEnabled: false };
    }
    const parsed = JSON.parse(raw) as Partial<{ motionMode: MotionMode; soundEnabled: boolean }>;
    return {
      motionMode: parsed.motionMode ?? 'reduced',
      soundEnabled: Boolean(parsed.soundEnabled),
    };
  } catch {
    return { motionMode: 'reduced', soundEnabled: false };
  }
}

function persistUserPrefs(prefs: { motionMode: MotionMode; soundEnabled: boolean }): void {
  try {
    localStorage.setItem('mindflow.prefs', JSON.stringify(prefs));
  } catch {
    // ignore storage errors
  }
}

function loadEInkSettings(): EInkSettings {
  try {
    const raw = localStorage.getItem('mindflow.eink');
    if (!raw) return { ...DEFAULT_EINK_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<EInkSettings>;
    return {
      refreshMode:
        parsed.refreshMode === 'frequent' ||
        parsed.refreshMode === 'subtle' ||
        parsed.refreshMode === 'off'
          ? parsed.refreshMode
          : DEFAULT_EINK_SETTINGS.refreshMode,
      ghosting:
        typeof parsed.ghosting === 'boolean' ? parsed.ghosting : DEFAULT_EINK_SETTINGS.ghosting,
      paperGrain:
        typeof parsed.paperGrain === 'boolean'
          ? parsed.paperGrain
          : DEFAULT_EINK_SETTINGS.paperGrain,
      editorialAccent:
        typeof parsed.editorialAccent === 'boolean'
          ? parsed.editorialAccent
          : DEFAULT_EINK_SETTINGS.editorialAccent,
      textScale:
        parsed.textScale === 'small' ||
        parsed.textScale === 'medium' ||
        parsed.textScale === 'large'
          ? parsed.textScale
          : DEFAULT_EINK_SETTINGS.textScale,
    };
  } catch {
    return { ...DEFAULT_EINK_SETTINGS };
  }
}

function persistEInkSettings(settings: EInkSettings): void {
  try {
    localStorage.setItem('mindflow.eink', JSON.stringify(settings));
  } catch {
    // ignore storage errors
  }
}

function recordLastVisitedChild(
  prev: Record<string, string>,
  doc: MindDocument,
  nodeId: string | undefined,
): Record<string, string> {
  if (!nodeId) return prev;
  const node = doc.nodes[nodeId];
  if (!node?.parentId) return prev;
  const parent = doc.nodes[node.parentId];
  if (!parent) return prev;
  if (parent.parentId === null) {
    const key = `${parent.id}:${node.side ?? 'right'}`;
    if (prev[key] === nodeId) return prev;
    return { ...prev, [key]: nodeId };
  }
  if (prev[parent.id] === nodeId) return prev;
  return { ...prev, [parent.id]: nodeId };
}

function dispatchEnsureVisible(nodeId: string): void {
  if (typeof window !== 'undefined' && nodeId) {
    window.dispatchEvent(
      new CustomEvent('mindflow:ensure-visible', { detail: { nodeId } }),
    );
  }
}

const SHAPE_LABELS: Record<NodeShape, string> = {
  rectangle: 'Plate',
  underline: 'Rule',
  rounded: 'Soft',
  pill: 'Pill',
  diamond: 'Frame',
};

function describeStylePatch(patch: Partial<NodeStyle>, clearedAll = false): string {
  if (clearedAll) return 'Reset node style';
  if ('branchColor' in patch) return patch.branchColor ? 'Branch ink' : 'Auto branch ink';
  if ('fillColor' in patch || 'textColor' in patch) {
    return patch.fillColor ? 'Node fill' : 'Auto node fill';
  }
  if ('shape' in patch) {
    return patch.shape ? `Shape → ${SHAPE_LABELS[patch.shape]}` : 'Default shape';
  }
  if ('fontPreset' in patch) {
    return patch.fontPreset
      ? `Font → ${getFontPresetById(patch.fontPreset).name}`
      : 'Map default font';
  }
  if ('fontSize' in patch) {
    return patch.fontSize ? `Text size ${patch.fontSize}px` : 'Auto text size';
  }
  if ('fontWeight' in patch) {
    return patch.fontWeight ? `Weight → ${patch.fontWeight}` : 'Auto weight';
  }
  if ('textAlign' in patch) {
    return patch.textAlign ? `Align ${patch.textAlign}` : 'Center align';
  }
  if ('branchStroke' in patch) {
    return patch.branchStroke ? `Branch line → ${patch.branchStroke}` : 'Solid branch line';
  }
  if ('width' in patch) {
    return patch.width ? `Width ${patch.width}px` : 'Auto width';
  }
  return 'Node style';
}

const SCOPE_LABELS: Record<StyleApplyScope, string> = {
  branch: 'branch',
  'same-level': 'same level',
  'whole-map': 'whole map',
};

const initialDoc = createSampleDocument();
const initialPrefs = loadUserPrefs();
const initialEInk = loadEInkSettings();

export const useMindStore = create<MindStoreState>((set, get) => ({
  document: initialDoc,
  filePath: null,
  isDirty: false,
  recentFiles: loadRecentFiles(),

  past: [],
  future: [],
  transactionStartDoc: null,

  selectedNodeIds: [initialDoc.roots[0]],
  lastVisitedChildByParent: {},
  selectedConnectionId: null,
  editingNodeId: null,
  editingInitialTitle: null,
  editingWasNewNode: false,
  editingSelectAll: true,
  connectingFromNodeId: null,

  viewport: initialDoc.viewport ?? { x: 0, y: 0, zoom: 1 },

  focusMode: false,
  activeTagFilterIds: [],
  searchQuery: '',
  searchOpen: false,
  searchMatchIds: [],
  searchActiveIndex: 0,

  leftSidebarOpen: false,
  rightInspectorOpen: false,
  minimapOpen: false,
  commandPaletteOpen: false,
  quickEntryOpen: false,
  shortcutsOpen: false,
  updateModalOpen: false,
  updateAvailableCount: 0,
  notePopoverNodeId: null,
  einkSettingsOpen: false,
  pendingStyleChange: null,
  toasts: [],

  motionMode: initialPrefs.motionMode,
  soundEnabled: initialPrefs.soundEnabled,

  einkSettings: initialEInk,
  einkFlashNonce: 0,
  einkGhostNonce: 0,

  setDocument: (doc, options = {}) => {
    const firstRoot = doc.roots[0];
    set({
      document: doc,
      filePath: options.filePath !== undefined ? options.filePath : null,
      isDirty: options.dirty ?? false,
      past: options.resetHistory === false ? get().past : [],
      future: options.resetHistory === false ? get().future : [],
      transactionStartDoc: null,
      selectedNodeIds: firstRoot ? [firstRoot] : [],
      selectedConnectionId: null,
      editingNodeId: null,
      editingInitialTitle: null,
      editingWasNewNode: false,
      editingSelectAll: true,
      connectingFromNodeId: null,
      notePopoverNodeId: null,
      pendingStyleChange: null,
      activeTagFilterIds: [],
      viewport: doc.viewport ?? { x: 0, y: 0, zoom: 1 },
    });
    get().triggerEInkRefresh('major');
    pluginRegistry.emit('document:change', doc);
  },

  newDocument: (title = 'Untitled Map', presetId) => {
    const doc = createEmptyDocument(title, presetId);
    if (presetId) {
      const preset = getMapPresetById(presetId);
      saveDefaultPresetId(preset.id);
      get().updateEInkSettings({ editorialAccent: preset.editorialAccent });
    }
    get().setDocument(doc, { filePath: null, resetHistory: true, dirty: false });
  },

  loadSampleDocument: () => {
    const doc = createSampleDocument();
    get().setDocument(doc, { filePath: null, resetHistory: true, dirty: false });
  },

  setFilePath: (filePath) => set({ filePath }),

  markSaved: (filePath) => {
    if (filePath !== undefined) {
      set({ isDirty: false, filePath });
      if (filePath) get().addRecentFile(filePath);
    } else {
      set({ isDirty: false });
    }
  },

  addRecentFile: (filePath) => {
    const next = [filePath, ...get().recentFiles.filter((p) => p !== filePath)].slice(0, 10);
    set({ recentFiles: next });
    try {
      localStorage.setItem('mindflow.recentFiles', JSON.stringify(next));
    } catch {
      // ignore storage quota errors
    }
  },

  mutateDocument: (fn, options = {}) => {
    const state = get();
    const nextDoc = fn(state.document);
    if (nextDoc === state.document) return;

    const recordHistory = options.recordHistory ?? true;
    const nextPast = recordHistory
      ? [...state.past.slice(-(MAX_HISTORY - 1)), state.document]
      : state.past;

    const nextMatches = state.searchQuery
      ? computeSearchMatches(nextDoc, state.searchQuery)
      : [];

    set({
      document: nextDoc,
      isDirty: true,
      past: nextPast,
      future: recordHistory ? [] : state.future,
      searchMatchIds: nextMatches,
    });

    pluginRegistry.emit('document:change', nextDoc);
    if (options.emitType === 'create' && options.affectedNodeId && nextDoc.nodes[options.affectedNodeId]) {
      pluginRegistry.emit('node:create', nextDoc.nodes[options.affectedNodeId], nextDoc);
    } else if (options.emitType === 'update' && options.affectedNodeId && nextDoc.nodes[options.affectedNodeId]) {
      pluginRegistry.emit('node:update', nextDoc.nodes[options.affectedNodeId], nextDoc);
    }
  },

  undo: () => {
    if (get().editingNodeId) {
      get().finishEditing();
    }
    const state = get();
    if (state.past.length === 0) return;
    const prevDoc = state.past[state.past.length - 1];
    const nextPast = state.past.slice(0, -1);
    const validSelected = state.selectedNodeIds.filter((id) => Boolean(prevDoc.nodes[id]));
    set({
      document: prevDoc,
      past: nextPast,
      future: [state.document, ...state.future.slice(0, MAX_HISTORY - 1)],
      isDirty: true,
      editingNodeId: null,
      editingInitialTitle: null,
      editingWasNewNode: false,
      pendingStyleChange: null,
      selectedNodeIds: validSelected.length > 0 ? validSelected : prevDoc.roots.slice(0, 1),
    });
    pluginRegistry.emit('document:change', prevDoc);
  },

  redo: () => {
    if (get().editingNodeId) {
      get().finishEditing();
    }
    const state = get();
    if (state.future.length === 0) return;
    const nextDoc = state.future[0];
    const nextFuture = state.future.slice(1);
    const validSelected = state.selectedNodeIds.filter((id) => Boolean(nextDoc.nodes[id]));
    set({
      document: nextDoc,
      past: [...state.past.slice(-(MAX_HISTORY - 1)), state.document],
      future: nextFuture,
      isDirty: true,
      editingNodeId: null,
      editingInitialTitle: null,
      editingWasNewNode: false,
      pendingStyleChange: null,
      selectedNodeIds: validSelected.length > 0 ? validSelected : nextDoc.roots.slice(0, 1),
    });
    pluginRegistry.emit('document:change', nextDoc);
  },

  beginTransaction: () => {
    const state = get();
    if (!state.transactionStartDoc) {
      set({ transactionStartDoc: state.document });
    }
  },

  commitTransaction: () => {
    const state = get();
    if (!state.transactionStartDoc) return;
    if (state.transactionStartDoc !== state.document) {
      set({
        past: [...state.past.slice(-(MAX_HISTORY - 1)), state.transactionStartDoc],
        future: [],
        transactionStartDoc: null,
      });
    } else {
      set({ transactionStartDoc: null });
    }
  },

  discardTransaction: () => {
    set({ transactionStartDoc: null });
  },

  addChild: (parentId, partial = {}, startEditing = false, insertIndex) => {
    if (get().editingNodeId) {
      get().finishEditing();
    }
    const state = get();
    const targetParent = parentId ?? state.selectedNodeIds[0] ?? state.document.roots[0];
    if (!targetParent) return '';
    let createdId = '';
    state.mutateDocument(
      (doc) => {
        const res = addChildNode(doc, targetParent, partial, insertIndex);
        createdId = res.nodeId;
        return res.doc;
      },
      { emitType: 'create', affectedNodeId: createdId },
    );
    if (createdId) {
      const nextDoc = get().document;
      const createdTitle = nextDoc.nodes[createdId]?.title ?? 'New Topic';
      set({
        selectedNodeIds: [createdId],
        lastVisitedChildByParent: recordLastVisitedChild(
          get().lastVisitedChildByParent,
          nextDoc,
          createdId,
        ),
        selectedConnectionId: null,
        editingNodeId: startEditing ? createdId : null,
        editingInitialTitle: startEditing ? createdTitle : null,
        editingWasNewNode: startEditing,
        editingSelectAll: true,
      });
      dispatchEnsureVisible(createdId);
      playMicroSound('spawn', get().soundEnabled);
      pluginRegistry.emit('node:create', nextDoc.nodes[createdId], nextDoc);
      pluginRegistry.emit('selection:change', [createdId], nextDoc);
    }
    return createdId;
  },

  addSibling: (nodeId, partial = {}, startEditing = false, placement = 'after') => {
    if (get().editingNodeId) {
      get().finishEditing();
    }
    const state = get();
    const target = nodeId ?? state.selectedNodeIds[0] ?? state.document.roots[0];
    if (!target) return '';
    let createdId = '';
    state.mutateDocument((doc) => {
      const res = addSiblingNode(doc, target, partial, placement);
      createdId = res.nodeId;
      return res.doc;
    });
    if (createdId) {
      const nextDoc = get().document;
      const createdTitle = nextDoc.nodes[createdId]?.title ?? 'New Topic';
      set({
        selectedNodeIds: [createdId],
        lastVisitedChildByParent: recordLastVisitedChild(
          get().lastVisitedChildByParent,
          nextDoc,
          createdId,
        ),
        selectedConnectionId: null,
        editingNodeId: startEditing ? createdId : null,
        editingInitialTitle: startEditing ? createdTitle : null,
        editingWasNewNode: startEditing,
        editingSelectAll: true,
      });
      dispatchEnsureVisible(createdId);
      playMicroSound('spawn', get().soundEnabled);
      pluginRegistry.emit('node:create', nextDoc.nodes[createdId], nextDoc);
      pluginRegistry.emit('selection:change', [createdId], nextDoc);
    }
    return createdId;
  },

  addRoot: (position, partial = {}, startEditing = false) => {
    if (get().editingNodeId) {
      get().finishEditing();
    }
    let createdId = '';
    get().mutateDocument((doc) => {
      const res = addRootNode(doc, position, partial);
      createdId = res.nodeId;
      return res.doc;
    });
    if (createdId) {
      const createdTitle = get().document.nodes[createdId]?.title ?? 'Central Topic';
      set({
        selectedNodeIds: [createdId],
        selectedConnectionId: null,
        editingNodeId: startEditing ? createdId : null,
        editingInitialTitle: startEditing ? createdTitle : null,
        editingWasNewNode: startEditing,
        editingSelectAll: true,
      });
      dispatchEnsureVisible(createdId);
      playMicroSound('spawn', get().soundEnabled);
      pluginRegistry.emit('node:create', get().document.nodes[createdId], get().document);
    }
    return createdId;
  },

  updateNodeById: (nodeId, patch, recordHistory = true) => {
    const prevDoc = get().document;
    get().mutateDocument((doc) => updateNode(doc, nodeId, patch), {
      recordHistory,
      emitType: 'update',
      affectedNodeId: nodeId,
    });
    const nextDoc = get().document;
    if (
      recordHistory &&
      nextDoc !== prevDoc &&
      patch.style !== undefined &&
      Object.keys(patch.style).length > 0 &&
      Object.keys(nextDoc.nodes).length > 1 &&
      nextDoc.nodes[nodeId]
    ) {
      set({
        pendingStyleChange: {
          id: createId('style'),
          sourceNodeId: nodeId,
          sourceDepth: getDepth(nextDoc, nodeId),
          label: describeStylePatch(patch.style),
          stylePatch: { ...patch.style },
        },
      });
    }
  },

  updateNodesByIds: (nodeIds, patch, options = {}) => {
    if (nodeIds.length === 0) return;
    const prevDoc = get().document;
    const recordHistory = options.recordHistory ?? true;
    get().mutateDocument(
      (doc) => updateNodes(doc, nodeIds, patch, { replaceStyle: options.replaceStyle }),
      {
        recordHistory,
        emitType: 'update',
        affectedNodeId: nodeIds[0],
      },
    );
    const nextDoc = get().document;
    const isClearAll = Boolean(options.replaceStyle && patch.style === undefined);
    const hasStylePatch = Boolean(patch.style && Object.keys(patch.style).length > 0);
    if (
      recordHistory &&
      nextDoc !== prevDoc &&
      (isClearAll || hasStylePatch) &&
      Object.keys(nextDoc.nodes).length > 1 &&
      nextDoc.nodes[nodeIds[0]]
    ) {
      set({
        pendingStyleChange: {
          id: createId('style'),
          sourceNodeId: nodeIds[0],
          sourceDepth: getDepth(nextDoc, nodeIds[0]),
          label: describeStylePatch(patch.style ?? {}, isClearAll),
          stylePatch: patch.style ? { ...patch.style } : {},
          clearedAll: isClearAll,
        },
      });
    }
  },

  applyNodeStyleToChildren: (parentId) => {
    const parent = get().document.nodes[parentId];
    if (!parent || parent.children.length === 0) return;
    get().mutateDocument((doc) => applyStyleToSubtree(doc, parentId), {
      recordHistory: true,
      emitType: 'update',
      affectedNodeId: parentId,
    });
    set({ pendingStyleChange: null });
    get().pushToast('Applied style to children', 'success');
  },

  applyNodeStyleToScope: (nodeId, scope) => {
    const doc = get().document;
    const node = doc.nodes[nodeId];
    if (!node) return;
    const style = node.style;
    const clearedAll = !style || Object.values(style).every((v) => v === undefined);
    let affected = 0;
    get().mutateDocument(
      (d) => {
        const res = applyStylePatchByScope(d, nodeId, style ?? {}, scope, { clearedAll });
        affected = res.affectedCount;
        return res.doc;
      },
      { recordHistory: true, emitType: 'update', affectedNodeId: nodeId },
    );
    set({ pendingStyleChange: null });
    get().triggerEInkRefresh('minor');
    get().pushToast(
      clearedAll
        ? `Unified ${SCOPE_LABELS[scope]} (${affected} nodes)`
        : `Applied node style to ${SCOPE_LABELS[scope]} (${affected} nodes)`,
      'success',
    );
  },

  applyPendingStyleToScope: (scope) => {
    const pending = get().pendingStyleChange;
    if (!pending) return;
    let affected = 0;
    get().mutateDocument(
      (d) => {
        const res = applyStylePatchByScope(
          d,
          pending.sourceNodeId,
          pending.stylePatch,
          scope,
          { clearedAll: pending.clearedAll },
        );
        affected = res.affectedCount;
        return res.doc;
      },
      { recordHistory: true, emitType: 'update', affectedNodeId: pending.sourceNodeId },
    );
    set({ pendingStyleChange: null });
    get().triggerEInkRefresh('minor');
    get().pushToast(
      `Applied "${pending.label}" to ${SCOPE_LABELS[scope]} (${affected} nodes)`,
      'success',
    );
  },

  dismissPendingStyleChange: () => set({ pendingStyleChange: null }),

  deleteSelected: (reparentChildren = false) => {
    const state = get();
    if (state.selectedConnectionId) {
      state.deleteConnectionById(state.selectedConnectionId);
      return;
    }
    if (state.selectedNodeIds.length > 0) {
      state.deleteNodeIds(state.selectedNodeIds, reparentChildren);
    }
  },

  deleteNodeIds: (nodeIds, reparentChildren = false) => {
    const state = get();
    const firstNode = state.document.nodes[nodeIds[0]];
    const fallbackParentId = firstNode?.parentId;
    state.mutateDocument((doc) => deleteNodes(doc, nodeIds, { reparentChildren }));
    const nextDoc = get().document;
    const nextSelected =
      fallbackParentId && nextDoc.nodes[fallbackParentId]
        ? [fallbackParentId]
        : nextDoc.roots.slice(0, 1);
    set({
      selectedNodeIds: nextSelected,
      editingNodeId: null,
      notePopoverNodeId: null,
      pendingStyleChange: null,
    });
    pluginRegistry.emit('node:delete', nodeIds, nextDoc);
    pluginRegistry.emit('selection:change', nextSelected, nextDoc);
  },

  reparent: (nodeId, newParentId, options = {}) => {
    get().mutateDocument((doc) => reparentNode(doc, nodeId, newParentId, options));
  },

  detachAsRoot: (nodeId, position) => {
    get().mutateDocument((doc) => detachNodeAsRoot(doc, nodeId, position));
  },

  reorderNode: (nodeId, newIndex) => {
    get().mutateDocument((doc) => reorderSibling(doc, nodeId, newIndex));
  },

  moveSelectedSibling: (delta) => {
    const state = get();
    const nodeId = state.selectedNodeIds[0];
    if (!nodeId) return;
    const doc = state.document;
    const node = doc.nodes[nodeId];
    if (!node?.parentId) return;
    const parent = doc.nodes[node.parentId];
    if (!parent) return;

    const sameSideOnly =
      parent.parentId === null && doc.defaultLayout === 'horizontal-balanced';
    const nodeSide = node.side ?? 'right';
    const siblingIndices = parent.children
      .map((cid, idx) => ({ cid, idx, side: doc.nodes[cid]?.side ?? 'right' }))
      .filter((item) => !sameSideOnly || item.side === nodeSide);

    const pos = siblingIndices.findIndex((item) => item.cid === nodeId);
    const swapPos = pos + delta;
    if (pos === -1 || swapPos < 0 || swapPos >= siblingIndices.length) return;

    const targetIndex = siblingIndices[swapPos].idx;
    state.reorderNode(nodeId, targetIndex);
    dispatchEnsureVisible(nodeId);
  },

  flipSelectedBranchSide: (side) => {
    const state = get();
    const nodeId = state.selectedNodeIds[0];
    if (!nodeId) return;
    const doc = state.document;
    const node = doc.nodes[nodeId];
    if (!node?.parentId) return;
    const parent = doc.nodes[node.parentId];
    if (!parent || parent.parentId !== null) return;
    if (doc.defaultLayout !== 'horizontal-balanced') return;
    if ((node.side ?? 'right') === side) return;
    state.reparent(nodeId, parent.id, { side });
    dispatchEnsureVisible(nodeId);
  },

  toggleNodeFold: (nodeId, forced) => {
    get().mutateDocument((doc) => toggleFold(doc, nodeId, forced));
    get().triggerEInkRefresh('minor');
    playMicroSound('fold', get().soundEnabled);
  },

  toggleNodeTask: (nodeId, enabled) => {
    get().mutateDocument((doc) => toggleTask(doc, nodeId, enabled), {
      emitType: 'update',
      affectedNodeId: nodeId,
    });
  },

  toggleNodesTask: (nodeIds, enabled) => {
    if (nodeIds.length === 0) return;
    const doc = get().document;
    const resolvedEnabled =
      enabled !== undefined
        ? enabled
        : !nodeIds.every((id) => Boolean(doc.nodes[id]?.task?.enabled));
    get().mutateDocument((d) => setNodesTask(d, nodeIds, resolvedEnabled), {
      emitType: 'update',
      affectedNodeId: nodeIds[0],
    });
  },

  toggleNodeTaskCompleted: (nodeId, completed) => {
    get().mutateDocument((doc) => toggleTaskCompleted(doc, nodeId, completed), {
      emitType: 'update',
      affectedNodeId: nodeId,
    });
    const nextDoc = get().document;
    const node = nextDoc.nodes[nodeId];
    if (node?.task?.completed) {
      const parentProgress = node.parentId
        ? computeTaskProgress(nextDoc, node.parentId)
        : { total: 0, completed: 0 };
      const allDone = parentProgress.total > 0 && parentProgress.completed === parentProgress.total;
      playMicroSound(allDone ? 'celebrate' : 'check', get().soundEnabled);
    }
  },

  cycleNodeTaskStatus: (nodeId) => {
    const prevStatus = getTaskStatus(get().document.nodes[nodeId]?.task);
    get().mutateDocument((doc) => cycleTaskStatus(doc, nodeId), {
      emitType: 'update',
      affectedNodeId: nodeId,
    });
    const nextDoc = get().document;
    const nextStatus = getTaskStatus(nextDoc.nodes[nodeId]?.task);
    if (nextStatus === 'done' && prevStatus !== 'done') {
      const pid = nextDoc.nodes[nodeId]?.parentId;
      const parentProgress = pid ? computeTaskProgress(nextDoc, pid) : { total: 0, completed: 0 };
      const allDone = parentProgress.total > 0 && parentProgress.completed === parentProgress.total;
      playMicroSound(allDone ? 'celebrate' : 'check', get().soundEnabled);
    }
  },

  setNodeTaskStatus: (nodeId, status) => {
    const prevStatus = getTaskStatus(get().document.nodes[nodeId]?.task);
    get().mutateDocument((doc) => setTaskStatus(doc, nodeId, status), {
      emitType: 'update',
      affectedNodeId: nodeId,
    });
    const nextDoc = get().document;
    if (status === 'done' && prevStatus !== 'done') {
      const pid = nextDoc.nodes[nodeId]?.parentId;
      const parentProgress = pid ? computeTaskProgress(nextDoc, pid) : { total: 0, completed: 0 };
      const allDone = parentProgress.total > 0 && parentProgress.completed === parentProgress.total;
      playMicroSound(allDone ? 'celebrate' : 'check', get().soundEnabled);
    }
  },

  toggleSubtreeTasksById: (nodeId) => {
    const prevProgress = computeTaskProgress(get().document, nodeId);
    const willComplete = prevProgress.total > 0 && prevProgress.completed < prevProgress.total;
    get().mutateDocument((doc) => toggleSubtreeTasks(doc, nodeId), {
      emitType: 'update',
      affectedNodeId: nodeId,
    });
    if (willComplete) {
      playMicroSound('celebrate', get().soundEnabled);
    }
  },

  sortNodeChildren: (nodeId) => {
    get().mutateDocument((doc) => sortChildren(doc, nodeId));
  },

  reorganizeLayout: () => {
    get().mutateDocument((doc) => {
      const nextNodes: Record<string, MindNode> = {};
      for (const [id, node] of Object.entries(doc.nodes)) {
        nextNodes[id] = node.manualOffset ? { ...node, manualOffset: undefined } : node;
      }
      return { ...doc, nodes: nextNodes, updatedAt: new Date().toISOString() };
    });
    get().pushToast('Reorganized layout', 'info');
  },

  startConnecting: (fromNodeId) => {
    const id = fromNodeId ?? get().selectedNodeIds[0];
    if (!id) return;
    set({ connectingFromNodeId: id });
    get().pushToast(
      'Click any target node to create cross-connection (Esc to cancel)',
      'info',
      'connecting-prompt',
    );
  },

  cancelConnecting: () => {
    set({ connectingFromNodeId: null });
    get().dismissToast('connecting-prompt');
  },

  completeConnection: (toNodeId) => {
    const state = get();
    const fromId = state.connectingFromNodeId;
    get().dismissToast('connecting-prompt');
    if (!fromId || fromId === toNodeId) {
      set({ connectingFromNodeId: null });
      return null;
    }
    let connId = '';
    state.mutateDocument((doc) => {
      const res = addConnection(doc, fromId, toNodeId);
      connId = res.connectionId;
      return res.doc;
    });
    set({
      connectingFromNodeId: null,
      selectedConnectionId: connId || null,
      selectedNodeIds: [],
    });
    return connId || null;
  },

  updateConnectionById: (connectionId, patch, recordHistory = true) => {
    get().mutateDocument((doc) => updateConnection(doc, connectionId, patch), {
      recordHistory,
    });
  },

  deleteConnectionById: (connectionId) => {
    get().mutateDocument((doc) => deleteConnection(doc, connectionId));
    if (get().selectedConnectionId === connectionId) {
      set({ selectedConnectionId: null });
    }
  },

  createTag: (name, color) => {
    let createdId = '';
    get().mutateDocument((doc) => {
      const res = addTag(doc, name, color);
      createdId = res.tagId;
      return res.doc;
    });
    return createdId;
  },

  updateTagById: (tagId, patch) => {
    get().mutateDocument((doc) => updateTag(doc, tagId, patch));
  },

  deleteTagById: (tagId) => {
    get().mutateDocument((doc) => deleteTag(doc, tagId));
    set({
      activeTagFilterIds: get().activeTagFilterIds.filter((id) => id !== tagId),
    });
  },

  toggleTagOnNode: (nodeId, tagId) => {
    get().mutateDocument((doc) => toggleNodeTag(doc, nodeId, tagId), {
      emitType: 'update',
      affectedNodeId: nodeId,
    });
  },

  setTagOnNodes: (nodeIds, tagId, assigned) => {
    if (nodeIds.length === 0) return;
    get().mutateDocument((doc) => setNodesTag(doc, nodeIds, tagId, assigned), {
      emitType: 'update',
      affectedNodeId: nodeIds[0],
    });
  },

  toggleTagFilter: (tagId) => {
    const active = get().activeTagFilterIds;
    const next = active.includes(tagId)
      ? active.filter((id) => id !== tagId)
      : [...active, tagId];
    set({ activeTagFilterIds: next });
  },

  clearTagFilters: () => set({ activeTagFilterIds: [] }),

  applyMapPreset: (presetId, options = {}) => {
    const preset = getMapPresetById(presetId);
    const unifyExisting = options.unifyExisting ?? true;
    saveDefaultPresetId(preset.id);
    get().mutateDocument((doc) => {
      const baseDoc = unifyExisting ? unifyDocumentStyles(doc).doc : doc;
      return {
        ...baseDoc,
        themeId: preset.themeId,
        fontPreset: preset.fontPreset,
        mapSkin: preset.mapSkin,
        canvasBackground: preset.canvasBackground,
        branchStyle: preset.branchStyle,
        density: preset.density,
        updatedAt: new Date().toISOString(),
      };
    });
    get().updateEInkSettings({ editorialAccent: preset.editorialAccent });
    set({ pendingStyleChange: null });
    get().triggerEInkRefresh('major');
    get().pushToast(`Applied "${preset.name}" preset`, 'success');
  },

  unifyMapStyles: () => {
    let cleared = 0;
    get().mutateDocument((doc) => {
      const res = unifyDocumentStyles(doc);
      cleared = res.clearedCount;
      return res.doc;
    });
    set({ pendingStyleChange: null });
    if (cleared > 0) {
      get().triggerEInkRefresh('minor');
      get().pushToast(
        `Unified ${cleared} ${cleared === 1 ? 'node' : 'nodes'} to map style`,
        'success',
      );
    } else {
      get().pushToast('All nodes already match map style', 'info');
    }
  },

  setTheme: (themeId) => {
    get().mutateDocument((doc) => ({
      ...doc,
      themeId,
      updatedAt: new Date().toISOString(),
    }));
    get().triggerEInkRefresh('major');
  },

  setFontPreset: (fontPreset) => {
    get().mutateDocument((doc) => ({
      ...doc,
      fontPreset,
      updatedAt: new Date().toISOString(),
    }));
    get().triggerEInkRefresh('minor');
  },

  setMapSkin: (mapSkin) => {
    get().mutateDocument((doc) => ({
      ...doc,
      mapSkin,
      updatedAt: new Date().toISOString(),
    }));
    get().triggerEInkRefresh('minor');
  },

  setDensity: (density) => {
    get().mutateDocument((doc) => ({
      ...doc,
      density,
      updatedAt: new Date().toISOString(),
    }));
  },

  updateTaskOptions: (patch) => {
    get().mutateDocument((doc) => ({
      ...doc,
      taskOptions: { ...(doc.taskOptions ?? {}), ...patch },
      updatedAt: new Date().toISOString(),
    }));
  },

  setLayout: (defaultLayout) => {
    get().mutateDocument((doc) => ({
      ...doc,
      defaultLayout,
      updatedAt: new Date().toISOString(),
    }));
    get().triggerEInkRefresh('major');
  },

  setSmartLayout: (enabled) => {
    get().mutateDocument((doc) => {
      if (!enabled) {
        return { ...doc, smartLayout: false, updatedAt: new Date().toISOString() };
      }
      const nextNodes: Record<string, MindNode> = {};
      for (const [id, node] of Object.entries(doc.nodes)) {
        nextNodes[id] = node.manualOffset ? { ...node, manualOffset: undefined } : node;
      }
      return {
        ...doc,
        smartLayout: true,
        nodes: nextNodes,
        updatedAt: new Date().toISOString(),
      };
    });
  },

  setBranchStyle: (branchStyle) => {
    get().mutateDocument((doc) => ({
      ...doc,
      branchStyle,
      updatedAt: new Date().toISOString(),
    }));
  },

  setCanvasBackground: (canvasBackground) => {
    get().mutateDocument((doc) => ({
      ...doc,
      canvasBackground,
      updatedAt: new Date().toISOString(),
    }));
  },

  setDocumentTitle: (title, recordHistory = true) => {
    get().mutateDocument(
      (doc) => ({
        ...doc,
        title: title.trim() || 'Untitled Map',
        updatedAt: new Date().toISOString(),
      }),
      { recordHistory },
    );
  },

  setEInkSettingsOpen: (einkSettingsOpen) => set({ einkSettingsOpen }),

  updateEInkSettings: (patch) => {
    const next = { ...get().einkSettings, ...patch };
    set({ einkSettings: next });
    persistEInkSettings(next);
  },

  triggerEInkRefresh: (kind = 'manual') => {
    const { einkSettings } = get();
    const shouldFlash =
      kind === 'manual' ||
      (kind === 'major' && einkSettings.refreshMode !== 'off') ||
      (kind === 'minor' && einkSettings.refreshMode === 'frequent');
    const shouldGhost = kind !== 'manual' && einkSettings.ghosting;
    set((s) => ({
      einkFlashNonce: shouldFlash ? s.einkFlashNonce + 1 : s.einkFlashNonce,
      einkGhostNonce: shouldGhost ? s.einkGhostNonce + 1 : kind === 'manual' ? 0 : s.einkGhostNonce,
    }));
  },

  selectNodes: (nodeIds, append = false) => {
    const editingId = get().editingNodeId;
    if (editingId && !(nodeIds.length === 1 && nodeIds[0] === editingId && !append)) {
      get().finishEditing();
    }
    const doc = get().document;
    const valid = nodeIds.filter((id) => Boolean(doc.nodes[id]));
    const next = append
      ? Array.from(new Set([...get().selectedNodeIds, ...valid]))
      : valid;
    const nextLastVisited =
      next.length === 1
        ? recordLastVisitedChild(get().lastVisitedChildByParent, doc, next[0])
        : get().lastVisitedChildByParent;
    set({
      selectedNodeIds: next,
      lastVisitedChildByParent: nextLastVisited,
      selectedConnectionId: null,
    });
    pluginRegistry.emit('selection:change', next, doc);
  },

  selectConnection: (connectionId) => {
    if (get().editingNodeId) {
      get().finishEditing();
    }
    set({
      selectedConnectionId: connectionId,
      selectedNodeIds: connectionId ? [] : get().selectedNodeIds,
      editingNodeId: null,
    });
  },

  clearSelection: () => {
    if (get().editingNodeId) {
      get().finishEditing();
    }
    set({
      selectedNodeIds: [],
      selectedConnectionId: null,
      editingNodeId: null,
      notePopoverNodeId: null,
    });
    pluginRegistry.emit('selection:change', [], get().document);
  },

  startEditing: (nodeId, initialText) => {
    const currEdit = get().editingNodeId;
    if (currEdit && currEdit !== nodeId) {
      get().finishEditing();
    }
    const node = get().document.nodes[nodeId];
    if (!node) return;
    const originalTitle = node.title;
    get().beginTransaction();
    if (initialText !== undefined) {
      get().updateNodeById(nodeId, { title: initialText }, false);
    }
    set({
      selectedNodeIds: [nodeId],
      selectedConnectionId: null,
      editingNodeId: nodeId,
      editingInitialTitle: originalTitle,
      editingWasNewNode: false,
      editingSelectAll: initialText === undefined,
    });
  },

  updateEditingTitle: (nodeId, title) => {
    const existing = get().document.nodes[nodeId];
    if (!existing || existing.title === title) return;
    get().updateNodeById(nodeId, { title }, false);
  },

  finishEditing: () => {
    const state = get();
    const nid = state.editingNodeId;
    if (!nid) return;
    const node = state.document.nodes[nid];
    if (node) {
      const trimmed = node.title.trim();
      if (!trimmed) {
        const fallback = state.editingInitialTitle?.trim() || 'New Topic';
        get().updateNodeById(nid, { title: fallback }, false);
      } else if (trimmed !== node.title) {
        get().updateNodeById(nid, { title: trimmed }, false);
      }
    }
    if (!state.editingWasNewNode) {
      get().commitTransaction();
    }
    set({
      editingNodeId: null,
      editingInitialTitle: null,
      editingWasNewNode: false,
      editingSelectAll: true,
    });
  },

  cancelEditing: () => {
    const state = get();
    const nid = state.editingNodeId;
    if (!nid) return;
    if (state.editingInitialTitle !== null && state.document.nodes[nid]) {
      get().updateNodeById(nid, { title: state.editingInitialTitle }, false);
    }
    if (!state.editingWasNewNode) {
      get().discardTransaction();
    }
    set({
      editingNodeId: null,
      editingInitialTitle: null,
      editingWasNewNode: false,
      editingSelectAll: true,
    });
  },

  stopEditing: () => {
    get().finishEditing();
  },

  copySelected: async () => {
    const state = get();
    if (state.selectedNodeIds.length === 0) return '';
    const { markdownText } = serializeNodesForClipboard(
      state.document,
      state.selectedNodeIds,
    );
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(markdownText);
      }
    } catch {
      // Clipboard API may require focus/permissions in headless tests
    }
    return markdownText;
  },

  cutSelected: async () => {
    const text = await get().copySelected();
    get().deleteSelected(false);
    return text;
  },

  pasteIntoSelected: (systemText) => {
    const state = get();
    const targetId = state.selectedNodeIds[0] ?? state.document.roots[0];
    if (!targetId) return [];
    let insertedIds: string[] = [];
    state.mutateDocument((doc) => {
      const res = pasteFromClipboardData(doc, targetId, systemText);
      insertedIds = res.insertedRootIds;
      return res.doc;
    });
    if (insertedIds.length > 0) {
      set({ selectedNodeIds: insertedIds });
    }
    return insertedIds;
  },

  duplicateSelected: () => {
    const state = get();
    const selectedId = state.selectedNodeIds[0];
    if (!selectedId) return;
    const node = state.document.nodes[selectedId];
    if (!node) return;
    serializeNodesForClipboard(state.document, [selectedId]);
    const targetParent = node.parentId ?? selectedId;
    let insertedIds: string[] = [];
    state.mutateDocument((doc) => {
      const res = pasteFromClipboardData(doc, targetParent);
      insertedIds = res.insertedRootIds;
      return res.doc;
    });
    if (insertedIds.length > 0) {
      set({ selectedNodeIds: insertedIds });
    }
  },

  applyQuickEntry: (outlineText, mode) => {
    const items = parseOutlineText(outlineText);
    if (items.length === 0) return;

    const state = get();
    const minDepth = Math.min(...items.map((i) => i.depth));
    const normalized = items.map((i) => ({ ...i, depth: i.depth - minDepth }));

    if (mode === 'child') {
      const targetId = state.selectedNodeIds[0] ?? state.document.roots[0];
      if (!targetId) return;
      let inserted: string[] = [];
      state.mutateDocument((doc) => {
        const res = subtreeItemsToNodes(doc, targetId, normalized);
        inserted = res.insertedRootIds;
        return res.doc;
      });
      if (inserted.length > 0) {
        set({ selectedNodeIds: [inserted[0]] });
      }
      state.pushToast(`Added ${items.length} nodes`, 'success');
      return;
    }

    // Create a new floating root with nested children
    const first = normalized[0];
    const rest = normalized.slice(1);
    const rootCount = state.document.roots.length;
    const pos = { x: 420, y: rootCount * 280 };
    let newRootId = '';
    state.mutateDocument((doc) => {
      const { doc: withRoot, nodeId } = addRootNode(doc, pos, {
        title: first.title,
        task: first.task,
        notes: first.notes.join('\n') || undefined,
      });
      newRootId = nodeId;
      if (rest.length === 0) return withRoot;
      return subtreeItemsToNodes(withRoot, nodeId, rest).doc;
    });
    if (newRootId) {
      set({ selectedNodeIds: [newRootId] });
    }
    state.pushToast(`Created new branch "${first.title}"`, 'success');
  },

  setViewport: (viewport) => {
    const next = { ...get().viewport, ...viewport };
    next.zoom = Math.max(0.2, Math.min(2.5, next.zoom));
    set({ viewport: next });
  },

  zoomBy: (delta, anchorClient) => {
    const curr = get().viewport;
    const nextZoom = Math.max(0.25, Math.min(2.5, Number((curr.zoom + delta).toFixed(2))));
    if (nextZoom === curr.zoom) return;
    if (anchorClient) {
      const scale = nextZoom / curr.zoom;
      const nx = anchorClient.x - (anchorClient.x - curr.x) * scale;
      const ny = anchorClient.y - (anchorClient.y - curr.y) * scale;
      set({ viewport: { x: nx, y: ny, zoom: nextZoom } });
    } else {
      set({ viewport: { ...curr, zoom: nextZoom } });
    }
  },

  toggleFocusMode: (forced) => {
    set((s) => ({ focusMode: forced !== undefined ? forced : !s.focusMode }));
    get().triggerEInkRefresh('minor');
  },

  setSearchOpen: (open) =>
    set((s) => ({
      searchOpen: open,
      searchMatchIds: open && s.searchQuery ? computeSearchMatches(s.document, s.searchQuery) : s.searchMatchIds,
    })),

  setSearchQuery: (query) => {
    const doc = get().document;
    const matches = computeSearchMatches(doc, query);
    set({
      searchQuery: query,
      searchMatchIds: matches,
      searchActiveIndex: 0,
      selectedNodeIds: matches.length > 0 ? [matches[0]] : get().selectedNodeIds,
    });
  },

  stepSearchMatch: (delta) => {
    const { searchMatchIds, searchActiveIndex } = get();
    if (searchMatchIds.length === 0) return;
    const nextIdx =
      (searchActiveIndex + delta + searchMatchIds.length) % searchMatchIds.length;
    set({
      searchActiveIndex: nextIdx,
      selectedNodeIds: [searchMatchIds[nextIdx]],
    });
  },

  toggleLeftSidebar: (forced) =>
    set((s) => ({
      leftSidebarOpen: forced !== undefined ? forced : !s.leftSidebarOpen,
    })),

  toggleRightInspector: (forced) =>
    set((s) => ({
      rightInspectorOpen: forced !== undefined ? forced : !s.rightInspectorOpen,
    })),

  toggleMinimap: (forced) =>
    set((s) => ({ minimapOpen: forced !== undefined ? forced : !s.minimapOpen })),

  setCommandPaletteOpen: (open) => set({ commandPaletteOpen: open }),
  setQuickEntryOpen: (open) => set({ quickEntryOpen: open }),
  setShortcutsOpen: (open) => set({ shortcutsOpen: open }),
  setUpdateModalOpen: (open) => set({ updateModalOpen: open }),
  setUpdateAvailableCount: (count) => set({ updateAvailableCount: count }),
  setNotePopoverNodeId: (nodeId) => set({ notePopoverNodeId: nodeId }),

  setMotionMode: (motionMode) => {
    set({ motionMode });
    persistUserPrefs({ motionMode, soundEnabled: get().soundEnabled });
  },

  setSoundEnabled: (soundEnabled) => {
    set({ soundEnabled });
    persistUserPrefs({ motionMode: get().motionMode, soundEnabled });
  },

  pushToast: (message, tone = 'info', fixedId) => {
    const id =
      fixedId ?? `toast_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    set((s) => ({
      toasts: [...s.toasts.filter((t) => t.id !== id).slice(-1), { id, message, tone }],
    }));
    if (!fixedId) {
      setTimeout(() => {
        get().dismissToast(id);
      }, 2800);
    }
  },

  dismissToast: (id) =>
    set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));

// Wire live PluginContext into PluginRegistry
pluginRegistry.setContextProvider(() => {
  const s = useMindStore.getState();
  return {
    getDocument: () => s.document,
    getSelectedNodeIds: () => s.selectedNodeIds,
    mutateDocument: (fn) => s.mutateDocument(fn),
    addChild: (parentId, partial) => s.addChild(parentId, partial, false),
    updateNode: (nodeId, patch) => s.updateNodeById(nodeId, patch),
    selectNodes: (nodeIds) => s.selectNodes(nodeIds),
    setTheme: (themeId) => s.setTheme(themeId),
    setLayout: (layout) => s.setLayout(layout),
    notify: (message, tone) => s.pushToast(message, tone),
  };
});
