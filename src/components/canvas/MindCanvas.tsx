import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { usePluginSnapshot } from '../../hooks/usePluginSnapshot';
import {
  DropTarget,
  LayoutNode,
  LayoutResult,
  UNDERLINE_STROKE_CENTER_INSET,
  computeLayout,
  findSmartDropTarget,
  isUnderlineNode,
} from '../../layout/engine';
import {
  MAX_CUSTOM_NODE_WIDTH,
  MIN_CUSTOM_NODE_WIDTH,
  measureNode,
} from '../../layout/measure';
import { getThemeById } from '../../model/defaults';
import { applyDropTargetToDocument, getSubtreeIds } from '../../model/graph';
import { computeBranchPath } from '../../layout/geometry';
import { DrawingStroke, MindNode, NodeShape, Side, ViewportState } from '../../model/types';
import { pluginRegistry } from '../../plugins/registry';
import { useMindStore } from '../../store/useMindStore';
import { parseImportedTextOrBuffer } from '../../utils/fileActions';
import { computeDimmedNodeSet } from '../../utils/focusFilter';
import { NotePopover } from '../modals/NotePopover';
import { BranchLayer, PreviewBranchSpec } from './BranchLayer';
import { CanvasControls } from './CanvasControls';
import { ConnectionLayer } from './ConnectionLayer';
import { ContextMenu, ContextMenuTarget } from './ContextMenu';
import { DrawingInteractionOverlay, DrawingStrokesSvg } from './DrawingLayer';
import { DrawingToolbar } from './DrawingToolbar';
import { Minimap } from './Minimap';
import { FloatingToolbarBox, NodeFloatingToolbar } from './NodeFloatingToolbar';
import { NodeItem } from './NodeItem';

interface CanvasHudOverlaysProps {
  containerRef: React.RefObject<HTMLDivElement | null>;
  containerSize: { width: number; height: number };
  layout: LayoutResult;
  toolbarNodes: MindNode[];
  toolbarBox: FloatingToolbarBox | null;
  toolbarCanDelete: boolean;
  noteNode?: MindNode;
  noteNodeLayout?: LayoutNode;
  minimapOpen: boolean;
  isConnecting: boolean;
  onCancelCameraAnim: () => void;
  onAnimateViewportTo: (target: Partial<ViewportState>, immediate?: boolean) => void;
  onFitToScreen: () => void;
  onSetBranchColor: (nodeIds: string[], color?: string) => void;
  onSetShape: (nodeIds: string[], shape?: NodeShape) => void;
  onAddChild: (nodeId: string) => void;
  onToggleTask: (nodeIds: string[]) => void;
  onOpenNote: (nodeId: string) => void;
  onToggleFold: (nodeId: string) => void;
  onStartConnect: (nodeId?: string) => void;
  onDelete: (nodeIds: string[]) => void;
  onReorganize: () => void;
  onZoomBy: (delta: number) => void;
  onShowShortcuts: () => void;
  onPanToWorld: (wx: number, wy: number) => void;
  onCloseMinimap: () => void;
  onSaveNotes: (nodeId: string, notes: string) => void;
  onCloseNote: () => void;
}

const CanvasHudOverlays: React.FC<CanvasHudOverlaysProps> = React.memo(
  ({
    containerRef,
    containerSize,
    layout,
    toolbarNodes,
    toolbarBox,
    toolbarCanDelete,
    noteNode,
    noteNodeLayout,
    minimapOpen,
    isConnecting,
    onCancelCameraAnim,
    onAnimateViewportTo,
    onFitToScreen,
    onSetBranchColor,
    onSetShape,
    onAddChild,
    onToggleTask,
    onOpenNote,
    onToggleFold,
    onStartConnect,
    onDelete,
    onReorganize,
    onZoomBy,
    onShowShortcuts,
    onPanToWorld,
    onCloseMinimap,
    onSaveNotes,
    onCloseNote,
  }) => {
    const viewport = useMindStore((s) => s.viewport);

    const noteScreenPos = noteNodeLayout
      ? {
          x:
            containerSize.width / 2 +
            viewport.x +
            (noteNodeLayout.x + noteNodeLayout.width + 14) * viewport.zoom +
            (containerRef.current?.getBoundingClientRect().left ?? 0),
          y:
            containerSize.height / 2 +
            viewport.y +
            noteNodeLayout.y * viewport.zoom +
            (containerRef.current?.getBoundingClientRect().top ?? 0),
        }
      : { x: 240, y: 120 };

    const toolbarIds = toolbarNodes.map((n) => n.id);
    const primaryToolbarNode = toolbarNodes[0];

    return (
      <>
        {toolbarNodes.length > 0 && toolbarBox && primaryToolbarNode && (
          <NodeFloatingToolbar
            nodes={toolbarNodes}
            anchorBox={toolbarBox}
            viewport={viewport}
            containerSize={containerSize}
            canDelete={toolbarCanDelete}
            onSetBranchColor={(color) => onSetBranchColor(toolbarIds, color)}
            onSetShape={(shape) => onSetShape(toolbarIds, shape)}
            onAddChild={() => onAddChild(primaryToolbarNode.id)}
            onToggleTask={() => onToggleTask(toolbarIds)}
            onOpenNote={() => onOpenNote(primaryToolbarNode.id)}
            onToggleFold={() => onToggleFold(primaryToolbarNode.id)}
            onStartConnect={() => onStartConnect(primaryToolbarNode.id)}
            onDelete={() => onDelete(toolbarIds)}
          />
        )}

        <CanvasControls
          zoom={viewport.zoom}
          isConnecting={isConnecting}
          onZoomIn={() => {
            onCancelCameraAnim();
            onZoomBy(0.12);
          }}
          onZoomOut={() => {
            onCancelCameraAnim();
            onZoomBy(-0.12);
          }}
          onResetZoom={() => onAnimateViewportTo({ zoom: 1 })}
          onFitToScreen={onFitToScreen}
          onReorganize={onReorganize}
          onStartConnect={() => onStartConnect()}
          onShowShortcuts={onShowShortcuts}
        />

        {minimapOpen && (
          <Minimap
            layout={layout}
            viewport={viewport}
            containerSize={containerSize}
            onPanToWorld={onPanToWorld}
            onClose={onCloseMinimap}
          />
        )}

        {noteNode && (
          <NotePopover
            node={noteNode}
            screenX={noteScreenPos.x}
            screenY={noteScreenPos.y}
            onSaveNotes={onSaveNotes}
            onClose={onCloseNote}
          />
        )}
      </>
    );
  },
);

interface MarqueeBox {
  startX: number;
  startY: number;
  endX: number;
  endY: number;
}

interface ActiveDragState {
  nodeId: string;
  isRoot: boolean;
  subtreeIds: Set<string>;
  grabOffset: { dx: number; dy: number };
  cursorWorld: { x: number; y: number };
  dropTarget: DropTarget;
}

interface BranchDragState {
  fromNodeId: string;
  cursorWorld: { x: number; y: number };
  side: Side;
  color: string;
  width: number;
  height: number;
}

interface CollapsingNodeGhost {
  id: string;
  title: string;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  width: number;
  height: number;
  color: string;
  depth: number;
  isUnderline: boolean;
  active: boolean;
}

export const MindCanvas: React.FC = () => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const worldRef = useRef<HTMLDivElement | null>(null);
  const pendingVpRef = useRef<ViewportState | null>(null);
  const vpSyncRafRef = useRef<number | null>(null);
  const [containerSize, setContainerSize] = useState({ width: 1000, height: 700 });
  const [spacePressed, setSpacePressed] = useState(false);
  const [isPanning, setIsPanning] = useState(false);
  const [marquee, setMarquee] = useState<MarqueeBox | null>(null);
  const [contextMenu, setContextMenu] = useState<ContextMenuTarget | null>(null);
  const [activeDrag, setActiveDrag] = useState<ActiveDragState | null>(null);
  const [branchDrag, setBranchDrag] = useState<BranchDragState | null>(null);
  const [unfoldingMap, setUnfoldingMap] = useState<Record<string, { dx: number; dy: number }>>({});
  const [collapsingGhosts, setCollapsingGhosts] = useState<CollapsingNodeGhost[]>([]);
  const [connectingCursorWorld, setConnectingCursorWorld] = useState<{ x: number; y: number } | null>(
    null,
  );
  const cameraAnimRef = useRef<number | null>(null);
  const seenNodesDocRef = useRef<string | null>(null);
  const seenNodeIdsRef = useRef<Set<string>>(new Set());
  const prevVisibleRef = useRef<{
    docId: string;
    visibleNodes: Record<string, LayoutNode>;
    nodes: Record<string, MindNode>;
    skin: string;
  } | null>(null);

  const pluginSnap = usePluginSnapshot();

  const doc = useMindStore((s) => s.document);
  const motionMode = useMindStore((s) => s.motionMode);
  const canvasMode = useMindStore((s) => s.canvasMode);
  const drawingTool = useMindStore((s) => s.drawingTool);
  const selectedStrokeIds = useMindStore((s) => s.selectedStrokeIds);
  const einkSettings = useMindStore((s) => s.einkSettings);
  const einkGhostNonce = useMindStore((s) => s.einkGhostNonce);
  const selectedNodeIds = useMindStore((s) => s.selectedNodeIds);
  const selectedConnectionId = useMindStore((s) => s.selectedConnectionId);
  const editingNodeId = useMindStore((s) => s.editingNodeId);
  const editingSelectAll = useMindStore((s) => s.editingSelectAll);
  const connectingFromNodeId = useMindStore((s) => s.connectingFromNodeId);
  const focusMode = useMindStore((s) => s.focusMode);
  const activeTagFilterIds = useMindStore((s) => s.activeTagFilterIds);
  const searchMatchIds = useMindStore((s) => s.searchMatchIds);
  const minimapOpen = useMindStore((s) => s.minimapOpen);
  const notePopoverNodeId = useMindStore((s) => s.notePopoverNodeId);

  const [activeStroke, setActiveStroke] = useState<DrawingStroke | null>(null);
  const [lassoPolygon, setLassoPolygon] = useState<{ x: number; y: number }[] | null>(null);
  const [erasingStrokeIds, setErasingStrokeIds] = useState<Set<string>>(() => new Set());
  const [lassoDragOffset, setLassoDragOffset] = useState<{ dx: number; dy: number } | null>(null);
  const [ghostSnapshot, setGhostSnapshot] = useState<{
    branchPaths: string[];
    nodeBoxes: { x: number; y: number; w: number; h: number }[];
  } | null>(null);
  const lastLayoutForGhostRef = useRef<{
    branchPaths: string[];
    nodeBoxes: { x: number; y: number; w: number; h: number }[];
  } | null>(null);
  const lastGhostNonceRef = useRef<number>(einkGhostNonce);

  const selectNodes = useMindStore((s) => s.selectNodes);
  const selectConnection = useMindStore((s) => s.selectConnection);
  const clearSelection = useMindStore((s) => s.clearSelection);
  const startEditing = useMindStore((s) => s.startEditing);
  const updateEditingTitle = useMindStore((s) => s.updateEditingTitle);
  const finishEditing = useMindStore((s) => s.finishEditing);
  const cancelEditing = useMindStore((s) => s.cancelEditing);
  const updateNodeById = useMindStore((s) => s.updateNodeById);
  const updateNodesByIds = useMindStore((s) => s.updateNodesByIds);
  const addChild = useMindStore((s) => s.addChild);
  const addSibling = useMindStore((s) => s.addSibling);
  const addRoot = useMindStore((s) => s.addRoot);
  const reparent = useMindStore((s) => s.reparent);
  const detachAsRoot = useMindStore((s) => s.detachAsRoot);
  const toggleNodeFold = useMindStore((s) => s.toggleNodeFold);
  const toggleNodeTask = useMindStore((s) => s.toggleNodeTask);
  const toggleNodesTask = useMindStore((s) => s.toggleNodesTask);
  const cycleNodeTaskStatus = useMindStore((s) => s.cycleNodeTaskStatus);
  const toggleSubtreeTasksById = useMindStore((s) => s.toggleSubtreeTasksById);
  const sortNodeChildren = useMindStore((s) => s.sortNodeChildren);
  const deleteNodeIds = useMindStore((s) => s.deleteNodeIds);
  const duplicateSelected = useMindStore((s) => s.duplicateSelected);
  const startConnecting = useMindStore((s) => s.startConnecting);
  const completeConnection = useMindStore((s) => s.completeConnection);
  const updateConnectionById = useMindStore((s) => s.updateConnectionById);
  const deleteConnectionById = useMindStore((s) => s.deleteConnectionById);
  const reorganizeLayout = useMindStore((s) => s.reorganizeLayout);
  const setViewport = useMindStore((s) => s.setViewport);
  const zoomBy = useMindStore((s) => s.zoomBy);
  const beginTransaction = useMindStore((s) => s.beginTransaction);
  const commitTransaction = useMindStore((s) => s.commitTransaction);
  const discardTransaction = useMindStore((s) => s.discardTransaction);
  const toggleMinimap = useMindStore((s) => s.toggleMinimap);
  const setShortcutsOpen = useMindStore((s) => s.setShortcutsOpen);
  const setNotePopoverNodeId = useMindStore((s) => s.setNotePopoverNodeId);
  const setDocument = useMindStore((s) => s.setDocument);
  const pushToast = useMindStore((s) => s.pushToast);

  const theme = useMemo(
    () => getThemeById(doc.themeId, pluginSnap.themes),
    [doc.themeId, pluginSnap.themes],
  );

  const decoratorCounts = useMemo(
    () => pluginRegistry.getDecoratorCounts(doc),
    [doc, pluginSnap.decorators],
  );

  const previewDoc = useMemo(() => {
    if (activeDrag && !activeDrag.isRoot && activeDrag.dropTarget.type !== 'canvas') {
      return applyDropTargetToDocument(doc, activeDrag.nodeId, activeDrag.dropTarget);
    }
    return doc;
  }, [doc, activeDrag]);

  const layout = useMemo(
    () => computeLayout(previewDoc, theme, { decoratorCounts }),
    [previewDoc, theme, decoratorCounts],
  );

  const renderLayout = useMemo(() => {
    if (!activeDrag || activeDrag.isRoot) {
      return {
        nodes: layout.nodes,
        branches: layout.branches,
        placeholderBox: null as LayoutNode | null,
      };
    }
    const isSmartCanvasFloat =
      activeDrag.dropTarget.type === 'canvas' && doc.smartLayout !== false;
    if (activeDrag.dropTarget.type === 'canvas' && !isSmartCanvasFloat) {
      return {
        nodes: layout.nodes,
        branches: layout.branches,
        placeholderBox: null as LayoutNode | null,
      };
    }
    const anchorBox = layout.nodes[activeDrag.nodeId];
    if (!anchorBox) {
      return {
        nodes: layout.nodes,
        branches: layout.branches,
        placeholderBox: null as LayoutNode | null,
      };
    }
    const placeholderBox =
      activeDrag.dropTarget.type !== 'canvas' ? anchorBox : null;
    const floatX = activeDrag.cursorWorld.x - activeDrag.grabOffset.dx;
    const floatY = activeDrag.cursorWorld.y - activeDrag.grabOffset.dy;
    const dx = floatX - anchorBox.x;
    const dy = floatY - anchorBox.y;

    const shiftedNodes: Record<string, LayoutNode> = { ...layout.nodes };
    for (const sid of activeDrag.subtreeIds) {
      const ln = shiftedNodes[sid];
      if (ln) {
        shiftedNodes[sid] = { ...ln, x: ln.x + dx, y: ln.y + dy };
      }
    }

    const shiftedBranches = layout.branches.map((b) => {
      const fromDragged = activeDrag.subtreeIds.has(b.fromId);
      const toDragged = activeDrag.subtreeIds.has(b.toId);
      if (fromDragged && toDragged) {
        return {
          ...b,
          fromX: b.fromX + dx,
          fromY: b.fromY + dy,
          toX: b.toX + dx,
          toY: b.toY + dy,
          toEndX: b.toEndX !== undefined ? b.toEndX + dx : undefined,
        };
      }
      if (toDragged) {
        return {
          ...b,
          toX: b.toX + dx,
          toY: b.toY + dy,
          toEndX: b.toEndX !== undefined ? b.toEndX + dx : undefined,
        };
      }
      return b;
    });

    return { nodes: shiftedNodes, branches: shiftedBranches, placeholderBox };
  }, [layout, activeDrag, doc.smartLayout]);

  const dimmedIds = useMemo(
    () => computeDimmedNodeSet(doc, selectedNodeIds, activeTagFilterIds, focusMode),
    [doc, selectedNodeIds, activeTagFilterIds, focusMode],
  );

  const selectedSet = useMemo(() => new Set(selectedNodeIds), [selectedNodeIds]);
  const searchMatchSet = useMemo(() => new Set(searchMatchIds), [searchMatchIds]);

  if (seenNodesDocRef.current !== doc.id) {
    seenNodesDocRef.current = doc.id;
    seenNodeIdsRef.current = new Set(Object.keys(doc.nodes));
  }
  const newlySpawnedNodes = new Set<string>();
  for (const id of Object.keys(doc.nodes)) {
    if (!seenNodeIdsRef.current.has(id)) {
      newlySpawnedNodes.add(id);
    }
  }
  useEffect(() => {
    for (const id of Object.keys(doc.nodes)) {
      seenNodeIdsRef.current.add(id);
    }
  }, [doc.nodes]);

  const immediateUnfoldOffsets = useMemo(() => {
    const prev = prevVisibleRef.current;
    if (!prev || prev.docId !== doc.id || activeDrag || motionMode === 'reduced') {
      return {} as Record<string, { dx: number; dy: number }>;
    }
    const next: Record<string, { dx: number; dy: number }> = {};
    for (const [id, ln] of Object.entries(layout.nodes)) {
      if (ln.hidden) continue;
      if (!prev.visibleNodes[id] && prev.nodes[id]) {
        // Locate nearest already-visible ancestor to bloom outward from
        let ancId = doc.nodes[id]?.parentId ?? null;
        while (ancId && !prev.visibleNodes[ancId]) {
          ancId = doc.nodes[ancId]?.parentId ?? null;
        }
        const anchor = (ancId ? layout.nodes[ancId] : null) ?? layout.nodes[ln.rootId];
        if (anchor) {
          next[id] = {
            dx: (anchor.x + anchor.width / 2 - (ln.x + ln.width / 2)) * 0.45,
            dy: (anchor.y + anchor.height / 2 - (ln.y + ln.height / 2)) * 0.45,
          };
        }
      }
    }
    return next;
  }, [doc, layout.nodes, activeDrag, motionMode]);

  useEffect(() => {
    const prev = prevVisibleRef.current;
    const currentVisible: Record<string, LayoutNode> = {};
    for (const [id, ln] of Object.entries(layout.nodes)) {
      if (!ln.hidden) currentVisible[id] = ln;
    }

    if (!prev || prev.docId !== doc.id) {
      prevVisibleRef.current = {
        docId: doc.id,
        visibleNodes: currentVisible,
        nodes: doc.nodes,
        skin: doc.mapSkin ?? 'cards',
      };
      setUnfoldingMap({});
      setCollapsingGhosts([]);
      return;
    }

    let unfoldTimer: ReturnType<typeof setTimeout> | undefined;
    let rafId = 0;
    let collapseTimer: ReturnType<typeof setTimeout> | undefined;

    if (Object.keys(immediateUnfoldOffsets).length > 0 && motionMode !== 'reduced') {
      setUnfoldingMap(immediateUnfoldOffsets);
      unfoldTimer = setTimeout(() => setUnfoldingMap({}), 220);
    }

    if (!activeDrag && motionMode !== 'reduced') {
      const nextCollapsing: CollapsingNodeGhost[] = [];
      for (const [id, prevLn] of Object.entries(prev.visibleNodes)) {
        const currLn = layout.nodes[id];
        const currNode = doc.nodes[id];
        if (currNode && (!currLn || currLn.hidden)) {
          let ancId = currNode.parentId;
          while (ancId && !currentVisible[ancId]) {
            ancId = doc.nodes[ancId]?.parentId ?? null;
          }
          const targetParent = ancId ? currentVisible[ancId] : currentVisible[prevLn.rootId];
          if (targetParent) {
            nextCollapsing.push({
              id,
              title: currNode.title,
              fromX: prevLn.x,
              fromY: prevLn.y,
              toX: targetParent.x + (targetParent.width - prevLn.width) / 2,
              toY: targetParent.y + (targetParent.height - prevLn.height) / 2,
              width: prevLn.width,
              height: prevLn.height,
              color: prevLn.branchColor,
              depth: prevLn.depth,
              isUnderline: isUnderlineNode(doc, currNode, prevLn.depth),
              active: false,
            });
          }
        }
      }
      if (nextCollapsing.length > 0) {
        setCollapsingGhosts(nextCollapsing);
        rafId = requestAnimationFrame(() => {
          setCollapsingGhosts((curr) => curr.map((g) => ({ ...g, active: true })));
        });
        collapseTimer = setTimeout(() => setCollapsingGhosts([]), 190);
      }
    }

    prevVisibleRef.current = {
      docId: doc.id,
      visibleNodes: currentVisible,
      nodes: doc.nodes,
      skin: doc.mapSkin ?? 'cards',
    };

    return () => {
      if (unfoldTimer) clearTimeout(unfoldTimer);
      if (rafId) cancelAnimationFrame(rafId);
      if (collapseTimer) clearTimeout(collapseTimer);
    };
  }, [doc, layout.nodes, activeDrag, motionMode, immediateUnfoldOffsets]);

  const effectiveUnfoldOffsets = useMemo(
    () => ({ ...unfoldingMap, ...immediateUnfoldOffsets }),
    [unfoldingMap, immediateUnfoldOffsets],
  );

  const applyWorldTransform = useCallback((vp: ViewportState) => {
    if (worldRef.current) {
      worldRef.current.style.transform = `translate3d(${vp.x}px, ${vp.y}px, 0) scale(${vp.zoom})`;
    }
  }, []);

  const scheduleViewportSync = useCallback(
    (nextVp: ViewportState) => {
      pendingVpRef.current = nextVp;
      applyWorldTransform(nextVp);
      if (vpSyncRafRef.current === null) {
        vpSyncRafRef.current = requestAnimationFrame(() => {
          vpSyncRafRef.current = null;
          const flush = pendingVpRef.current;
          pendingVpRef.current = null;
          if (flush) {
            setViewport(flush);
          }
        });
      }
    },
    [applyWorldTransform, setViewport],
  );

  // Keep DOM world transform synced with store viewport without re-rendering nodes/branches
  useEffect(() => {
    applyWorldTransform(useMindStore.getState().viewport);
    const unsub = useMindStore.subscribe((state, prev) => {
      if (state.viewport !== prev.viewport && !pendingVpRef.current) {
        applyWorldTransform(state.viewport);
      }
    });
    return () => {
      unsub();
      if (vpSyncRafRef.current !== null) {
        cancelAnimationFrame(vpSyncRafRef.current);
        vpSyncRafRef.current = null;
      }
    };
  }, [applyWorldTransform]);

  const cancelCameraAnim = useCallback(() => {
    if (cameraAnimRef.current !== null) {
      cancelAnimationFrame(cameraAnimRef.current);
      cameraAnimRef.current = null;
    }
  }, []);

  const animateViewportTo = useCallback(
    (target: Partial<{ x: number; y: number; zoom: number }>, immediate = false) => {
      cancelCameraAnim();
      const curr = pendingVpRef.current ?? useMindStore.getState().viewport;
      const to = {
        x: target.x ?? curr.x,
        y: target.y ?? curr.y,
        zoom: target.zoom ?? curr.zoom,
      };
      if (immediate || motionMode === 'reduced') {
        pendingVpRef.current = null;
        applyWorldTransform(to);
        setViewport(to);
        return;
      }
      const duration = motionMode === 'expressive' ? 190 : 130;
      const startTime = performance.now();
      const tick = (now: number) => {
        const elapsed = now - startTime;
        const t = Math.min(1, elapsed / duration);
        const eased = 1 - Math.pow(1 - t, 3);
        const step = {
          x: curr.x + (to.x - curr.x) * eased,
          y: curr.y + (to.y - curr.y) * eased,
          zoom: curr.zoom + (to.zoom - curr.zoom) * eased,
        };
        pendingVpRef.current = null;
        applyWorldTransform(step);
        setViewport(step);
        if (t < 1) {
          cameraAnimRef.current = requestAnimationFrame(tick);
        } else {
          cameraAnimRef.current = null;
        }
      };
      cameraAnimRef.current = requestAnimationFrame(tick);
    },
    [cancelCameraAnim, motionMode, applyWorldTransform, setViewport],
  );

  // Measure container size
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      setContainerSize({ width: rect.width, height: rect.height });
    };
    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const clientToWorld = useCallback(
    (clientX: number, clientY: number) => {
      const rect = containerRef.current?.getBoundingClientRect();
      const vp = pendingVpRef.current ?? useMindStore.getState().viewport;
      if (!rect) return { x: 0, y: 0 };
      const sx = clientX - rect.left;
      const sy = clientY - rect.top;
      return {
        x: (sx - rect.width / 2 - vp.x) / vp.zoom,
        y: (sy - rect.height / 2 - vp.y) / vp.zoom,
      };
    },
    [],
  );

  const fitToScreen = useCallback(
    (immediate = false) => {
      const el = containerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.width < 10 || rect.height < 10) return;
      const b = layout.bounds;
      const zoom = Math.max(
        0.35,
        Math.min(
          1.05,
          Math.min(
            (rect.width - 120) / Math.max(120, b.width),
            (rect.height - 160) / Math.max(120, b.height),
          ),
        ),
      );
      const cx = (b.minX + b.maxX) / 2;
      const cy = (b.minY + b.maxY) / 2;
      animateViewportTo(
        {
          zoom: Number(zoom.toFixed(2)),
          x: -cx * zoom,
          y: -cy * zoom - 12,
        },
        immediate,
      );
    },
    [layout.bounds, animateViewportTo],
  );

  const lastFittedKey = useRef<string | null>(null);
  useEffect(() => {
    const key = `${doc.id}:${doc.defaultLayout}`;
    if (containerSize.width > 100 && lastFittedKey.current !== key) {
      const isInitial = lastFittedKey.current === null;
      lastFittedKey.current = key;
      fitToScreen(isInitial);
    }
  }, [doc.id, doc.defaultLayout, containerSize.width, fitToScreen]);

  const panToNode = useCallback(
    (nodeId: string) => {
      const ln = layout.nodes[nodeId];
      if (!ln || ln.hidden) return;
      const vp = pendingVpRef.current ?? useMindStore.getState().viewport;
      const cx = ln.x + ln.width / 2;
      const cy = ln.y + ln.height / 2;
      animateViewportTo({
        x: -cx * vp.zoom,
        y: -cy * vp.zoom,
      });
    },
    [layout.nodes, animateViewportTo],
  );

  const ensureNodeVisible = useCallback(
    (nodeId: string) => {
      const el = containerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.width < 120 || rect.height < 120) return;
      const latestDoc = useMindStore.getState().document;
      const latestLayout = computeLayout(latestDoc, theme, { decoratorCounts });
      const ln = latestLayout.nodes[nodeId];
      if (!ln || ln.hidden) return;

      const vp = pendingVpRef.current ?? useMindStore.getState().viewport;
      const left = rect.width / 2 + vp.x + ln.x * vp.zoom;
      const right = rect.width / 2 + vp.x + (ln.x + ln.width) * vp.zoom;
      const top = rect.height / 2 + vp.y + ln.y * vp.zoom;
      const bottom = rect.height / 2 + vp.y + (ln.y + ln.height) * vp.zoom;

      const padX = 84;
      const padTop = 96;
      const padBottom = 88;
      let dx = 0;
      let dy = 0;

      if (left < padX) dx = padX - left;
      else if (right > rect.width - padX) dx = rect.width - padX - right;

      if (top < padTop) dy = padTop - top;
      else if (bottom > rect.height - padBottom) dy = rect.height - padBottom - bottom;

      if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
        animateViewportTo({ x: vp.x + dx, y: vp.y + dy });
      }
    },
    [theme, decoratorCounts, animateViewportTo],
  );

  // Listen to global fit/pan/ensure-visible events
  useEffect(() => {
    const onFit = () => fitToScreen(false);
    const onPan = (e: Event) => {
      const detail = (e as CustomEvent<{ nodeId: string }>).detail;
      if (detail?.nodeId) panToNode(detail.nodeId);
    };
    const onEnsure = (e: Event) => {
      const detail = (e as CustomEvent<{ nodeId: string }>).detail;
      if (detail?.nodeId) ensureNodeVisible(detail.nodeId);
    };
    window.addEventListener('mindflow:fit-to-screen', onFit);
    window.addEventListener('mindflow:pan-to-node', onPan);
    window.addEventListener('mindflow:ensure-visible', onEnsure);
    return () => {
      window.removeEventListener('mindflow:fit-to-screen', onFit);
      window.removeEventListener('mindflow:pan-to-node', onPan);
      window.removeEventListener('mindflow:ensure-visible', onEnsure);
    };
  }, [fitToScreen, panToNode, ensureNodeVisible]);

  // Track Spacebar for panning
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)) {
        setSpacePressed(true);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') setSpacePressed(false);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  // Zero-rerender 120Hz wheel pan + Ctrl/Meta+Wheel zoom around cursor
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      cancelCameraAnim();
      const vp = pendingVpRef.current ?? useMindStore.getState().viewport;
      if (e.ctrlKey || e.metaKey) {
        const rect = el.getBoundingClientRect();
        const sx = e.clientX - rect.left;
        const sy = e.clientY - rect.top;
        const worldX = (sx - rect.width / 2 - vp.x) / vp.zoom;
        const worldY = (sy - rect.height / 2 - vp.y) / vp.zoom;
        const factor = e.deltaY < 0 ? 1.09 : 0.91;
        const nextZoom = Math.max(0.25, Math.min(2.5, Number((vp.zoom * factor).toFixed(3))));
        scheduleViewportSync({
          zoom: nextZoom,
          x: sx - rect.width / 2 - worldX * nextZoom,
          y: sy - rect.height / 2 - worldY * nextZoom,
        });
      } else {
        scheduleViewportSync({
          zoom: vp.zoom,
          x: vp.x - e.deltaX,
          y: vp.y - e.deltaY,
        });
      }
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [scheduleViewportSync, cancelCameraAnim]);

  // Connecting mode cursor preview
  useEffect(() => {
    if (!connectingFromNodeId) {
      setConnectingCursorWorld(null);
      return;
    }
    const onMove = (e: MouseEvent) => {
      setConnectingCursorWorld(clientToWorld(e.clientX, e.clientY));
    };
    window.addEventListener('mousemove', onMove);
    return () => window.removeEventListener('mousemove', onMove);
  }, [connectingFromNodeId, clientToWorld]);

  const startPanDrag = (startEvent: React.MouseEvent) => {
    cancelCameraAnim();
    setIsPanning(true);
    const startClient = { x: startEvent.clientX, y: startEvent.clientY };
    const startVp = pendingVpRef.current ?? useMindStore.getState().viewport;

    const onMove = (ev: MouseEvent) => {
      scheduleViewportSync({
        zoom: startVp.zoom,
        x: startVp.x + (ev.clientX - startClient.x),
        y: startVp.y + (ev.clientY - startClient.y),
      });
    };
    const onUp = () => {
      setIsPanning(false);
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const handleCanvasMouseDown = (e: React.MouseEvent) => {
    setContextMenu(null);
    if (e.button === 1 || (e.button === 0 && spacePressed)) {
      e.preventDefault();
      startPanDrag(e);
      return;
    }
    if (e.button !== 0) return;

    if (editingNodeId) {
      finishEditing();
    }
    if (notePopoverNodeId) {
      setNotePopoverNodeId(null);
    }

    const startWorld = clientToWorld(e.clientX, e.clientY);
    let moved = false;

    const onMove = (ev: MouseEvent) => {
      const dist = Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY);
      if (dist > 4) moved = true;
      if (moved) {
        const currWorld = clientToWorld(ev.clientX, ev.clientY);
        setMarquee({
          startX: startWorld.x,
          startY: startWorld.y,
          endX: currWorld.x,
          endY: currWorld.y,
        });
      }
    };

    const onUp = (ev: MouseEvent) => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      if (!moved) {
        if (!ev.shiftKey && !ev.metaKey) {
          clearSelection();
        }
        return;
      }

      const endWorld = clientToWorld(ev.clientX, ev.clientY);
      const minX = Math.min(startWorld.x, endWorld.x);
      const maxX = Math.max(startWorld.x, endWorld.x);
      const minY = Math.min(startWorld.y, endWorld.y);
      const maxY = Math.max(startWorld.y, endWorld.y);

      const hits: string[] = [];
      for (const ln of Object.values(layout.nodes)) {
        if (ln.hidden) continue;
        const intersects =
          ln.x <= maxX && ln.x + ln.width >= minX && ln.y <= maxY && ln.y + ln.height >= minY;
        if (intersects) hits.push(ln.id);
      }
      selectNodes(hits, ev.shiftKey || ev.metaKey);
      setMarquee(null);
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const handleCanvasDoubleClick = (e: React.MouseEvent) => {
    if (e.target !== containerRef.current && !(e.target as HTMLElement).classList.contains('mf-canvas-world')) {
      return;
    }
    const worldPt = clientToWorld(e.clientX, e.clientY);
    addRoot(worldPt, { title: 'Central Topic' }, true);
  };

  const handleNodePointerDown = useCallback(
    (e: React.MouseEvent, nodeId: string) => {
      e.stopPropagation();
      setContextMenu(null);

      if (useMindStore.getState().connectingFromNodeId) {
        if (e.button === 0) {
          completeConnection(nodeId);
        }
        return;
      }

      if (e.button === 1 || spacePressed) {
        startPanDrag(e);
        return;
      }

      const append = e.shiftKey || e.metaKey;
      const alreadySelected = useMindStore.getState().selectedNodeIds.includes(nodeId);
      if (!alreadySelected || append) {
        selectNodes([nodeId], append);
      }

      if (e.button !== 0 || useMindStore.getState().editingNodeId === nodeId) return;

      const node = useMindStore.getState().document.nodes[nodeId];
      if (!node) return;

      const startClient = { x: e.clientX, y: e.clientY };
      const startRootPos = node.position ?? { x: 0, y: 0 };
      const startOffset = node.manualOffset ?? { dx: 0, dy: 0 };
      let startedDrag = false;
      let latestTarget: DropTarget | null = null;
      let baseDocSnapshot = useMindStore.getState().document;
      let baseLayoutSnapshot = layout;
      let subtreeIds = new Set<string>([nodeId]);
      let grabOffset = { dx: 40, dy: 18 };

      const onMove = (ev: MouseEvent) => {
        const dist = Math.hypot(ev.clientX - startClient.x, ev.clientY - startClient.y);
        if (!startedDrag && dist > 6) {
          startedDrag = true;
          beginTransaction();
          baseDocSnapshot = useMindStore.getState().document;
          baseLayoutSnapshot = computeLayout(baseDocSnapshot, theme, { decoratorCounts });
          subtreeIds = new Set(getSubtreeIds(baseDocSnapshot, nodeId));
          const startWorld = clientToWorld(startClient.x, startClient.y);
          const box = baseLayoutSnapshot.nodes[nodeId];
          grabOffset = box
            ? { dx: startWorld.x - box.x, dy: startWorld.y - box.y }
            : { dx: 40, dy: 18 };
        }
        if (!startedDrag) return;

        const worldPt = clientToWorld(ev.clientX, ev.clientY);
        const vp = useMindStore.getState().viewport;
        const dxWorld = (ev.clientX - startClient.x) / vp.zoom;
        const dyWorld = (ev.clientY - startClient.y) / vp.zoom;

        if (node.parentId === null) {
          updateNodeById(
            nodeId,
            {
              position: {
                x: Math.round(startRootPos.x + dxWorld),
                y: Math.round(startRootPos.y + dyWorld),
              },
            },
            false,
          );
          const canvasTarget: DropTarget = { type: 'canvas', worldPoint: worldPt };
          latestTarget = canvasTarget;
          setActiveDrag({
            nodeId,
            isRoot: true,
            subtreeIds,
            grabOffset,
            cursorWorld: worldPt,
            dropTarget: canvasTarget,
          });
        } else {
          const isSmart = baseDocSnapshot.smartLayout !== false;
          const target = findSmartDropTarget(
            worldPt,
            subtreeIds,
            baseLayoutSnapshot,
            baseDocSnapshot,
          );
          latestTarget = target;
          if (target.type === 'canvas' && !isSmart) {
            updateNodeById(
              nodeId,
              {
                manualOffset: {
                  dx: Math.round(startOffset.dx + dxWorld),
                  dy: Math.round(startOffset.dy + dyWorld),
                },
              },
              false,
            );
          }
          setActiveDrag({
            nodeId,
            isRoot: false,
            subtreeIds,
            grabOffset,
            cursorWorld: worldPt,
            dropTarget: target,
          });
        }
      };

      const onUp = (ev: MouseEvent) => {
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
        setActiveDrag(null);

        if (!startedDrag) return;

        const currentDoc = useMindStore.getState().document;
        const mutatedDuringDrag = currentDoc !== baseDocSnapshot;
        if (latestTarget && latestTarget.type !== 'canvas') {
          if (!mutatedDuringDrag) {
            discardTransaction();
          }
          if (latestTarget.type === 'inside') {
            reparent(nodeId, latestTarget.targetId, { side: latestTarget.side });
          } else {
            const targetNode = currentDoc.nodes[latestTarget.targetId];
            if (targetNode?.parentId) {
              const parent = currentDoc.nodes[targetNode.parentId];
              const siblingsWithoutDragged = parent.children.filter((id) => id !== nodeId);
              const targetIdx = siblingsWithoutDragged.indexOf(targetNode.id);
              if (targetIdx >= 0) {
                const insertIdx =
                  latestTarget.type === 'before' ? targetIdx : targetIdx + 1;
                reparent(nodeId, targetNode.parentId, {
                  index: insertIdx,
                  side: targetNode.side,
                });
              }
            }
          }
          if (mutatedDuringDrag) {
            commitTransaction();
          }
          return;
        } else if (ev.altKey && node.parentId !== null) {
          if (!mutatedDuringDrag) {
            discardTransaction();
          }
          detachAsRoot(nodeId, clientToWorld(ev.clientX, ev.clientY));
          if (mutatedDuringDrag) {
            commitTransaction();
          }
          return;
        }

        commitTransaction();
      };

      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
    },
    [
      spacePressed,
      completeConnection,
      selectNodes,
      beginTransaction,
      commitTransaction,
      discardTransaction,
      clientToWorld,
      updateNodeById,
      layout,
      theme,
      decoratorCounts,
      reparent,
      detachAsRoot,
    ],
  );

  const handleNodeDoubleClick = useCallback(
    (e: React.MouseEvent, nodeId: string) => {
      e.stopPropagation();
      startEditing(nodeId);
    },
    [startEditing],
  );

  const handleNodeContextMenu = useCallback(
    (e: React.MouseEvent, nodeId: string) => {
      e.preventDefault();
      e.stopPropagation();
      if (!useMindStore.getState().selectedNodeIds.includes(nodeId)) {
        selectNodes([nodeId]);
      }
      setContextMenu({ type: 'node', nodeId, x: e.clientX, y: e.clientY });
    },
    [selectNodes],
  );

  const handleFinishAndAddChild = useCallback(
    (nodeId: string) => {
      addChild(nodeId, { title: 'New Topic' }, true);
    },
    [addChild],
  );

  const handleFinishAndAddSibling = useCallback(
    (nodeId: string) => {
      addSibling(nodeId, { title: 'New Topic' }, true, 'after');
    },
    [addSibling],
  );

  const handleResizeWidthPointerDown = useCallback(
    (e: React.MouseEvent, nodeId: string, side: Side) => {
      if (e.button !== 0) return;
      e.preventDefault();
      const box = renderLayout.nodes[nodeId] ?? layout.nodes[nodeId];
      if (!box) return;
      beginTransaction();
      const startClientX = e.clientX;
      const startWidth = box.width;
      const zoom = (pendingVpRef.current ?? useMindStore.getState().viewport).zoom || 1;
      const dirSign = side === 'left' ? -1 : 1;

      const onMove = (ev: MouseEvent) => {
        const deltaWorld = ((ev.clientX - startClientX) / zoom) * dirSign;
        const nextWidth = Math.max(
          MIN_CUSTOM_NODE_WIDTH,
          Math.min(MAX_CUSTOM_NODE_WIDTH, Math.round(startWidth + deltaWorld)),
        );
        updateNodeById(nodeId, { style: { width: nextWidth } }, false);
      };

      const onUp = () => {
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
        commitTransaction();
      };

      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
    },
    [renderLayout.nodes, layout.nodes, beginTransaction, updateNodeById, commitTransaction],
  );

  const handleResetWidth = useCallback(
    (nodeId: string) => {
      updateNodeById(nodeId, { style: { width: undefined } });
    },
    [updateNodeById],
  );

  const getZoom = useCallback(
    () => (pendingVpRef.current ?? useMindStore.getState().viewport).zoom,
    [],
  );

  const handleContextMenuConnection = useCallback((e: React.MouseEvent, cid: string) => {
    setContextMenu({ type: 'connection', connectionId: cid, x: e.clientX, y: e.clientY });
  }, []);

  const handleHudSetBranchColor = useCallback(
    (nodeIds: string[], color?: string) => {
      if (nodeIds.length === 1) {
        updateNodeById(nodeIds[0], { style: { branchColor: color } });
      } else {
        updateNodesByIds(nodeIds, { style: { branchColor: color } });
      }
    },
    [updateNodeById, updateNodesByIds],
  );

  const handleHudSetShape = useCallback(
    (nodeIds: string[], shape?: NodeShape) => {
      if (nodeIds.length === 1) {
        updateNodeById(nodeIds[0], { style: { shape } });
      } else {
        updateNodesByIds(nodeIds, { style: { shape } });
      }
    },
    [updateNodeById, updateNodesByIds],
  );

  const handleHudToggleTask = useCallback(
    (nodeIds: string[]) => {
      if (nodeIds.length === 1) {
        toggleNodeTask(nodeIds[0]);
      } else {
        toggleNodesTask(nodeIds);
      }
    },
    [toggleNodeTask, toggleNodesTask],
  );

  const handleHudAddChild = useCallback(
    (nodeId: string) => {
      addChild(nodeId, { title: 'New Topic' }, true);
    },
    [addChild],
  );

  const handleHudDelete = useCallback(
    (nodeIds: string[]) => {
      deleteNodeIds(nodeIds);
    },
    [deleteNodeIds],
  );

  const handleHudFitToScreen = useCallback(() => fitToScreen(false), [fitToScreen]);
  const handleHudShowShortcuts = useCallback(() => setShortcutsOpen(true), [setShortcutsOpen]);
  const handleHudCloseMinimap = useCallback(() => toggleMinimap(false), [toggleMinimap]);
  const handleHudSaveNotes = useCallback(
    (nid: string, notes: string) => updateNodeById(nid, { notes: notes || undefined }),
    [updateNodeById],
  );
  const handleHudCloseNote = useCallback(() => setNotePopoverNodeId(null), [setNotePopoverNodeId]);
  const handleHudPanToWorld = useCallback(
    (wx: number, wy: number) => {
      cancelCameraAnim();
      const vp = pendingVpRef.current ?? useMindStore.getState().viewport;
      scheduleViewportSync({
        zoom: vp.zoom,
        x: -wx * vp.zoom,
        y: -wy * vp.zoom,
      });
    },
    [cancelCameraAnim, scheduleViewportSync],
  );

  const handleQuickAddChild = useCallback(
    (nodeId: string, preferredSide?: Side) => {
      addChild(
        nodeId,
        { title: 'New Topic', ...(preferredSide ? { side: preferredSide } : {}) },
        true,
      );
    },
    [addChild],
  );

  const handleQuickAddPointerDown = useCallback(
    (e: React.MouseEvent, fromNodeId: string, preferredSide?: Side) => {
      if (e.button !== 0) return;
      const startDoc = useMindStore.getState().document;
      const fromNode = startDoc.nodes[fromNodeId];
      const fromLayout = renderLayout.nodes[fromNodeId] ?? layout.nodes[fromNodeId];
      if (!fromNode || !fromLayout) {
        handleQuickAddChild(fromNodeId, preferredSide);
        return;
      }

      const startClient = { x: e.clientX, y: e.clientY };
      let startedDrag = false;
      let latestDrag: BranchDragState | null = null;

      const ghostDim = measureNode(
        startDoc,
        {
          id: '__branch_drag_ghost__',
          parentId: fromNodeId,
          side: preferredSide ?? fromLayout.side,
          children: [],
          title: 'New Topic',
          tagIds: [],
          createdAt: '',
          updatedAt: '',
        },
        fromLayout.depth + 1,
      );

      const previewColor =
        fromLayout.depth === 0
          ? theme.branchPalette[fromNode.children.length % theme.branchPalette.length]
          : fromLayout.branchColor;

      const onMove = (ev: MouseEvent) => {
        const dist = Math.hypot(ev.clientX - startClient.x, ev.clientY - startClient.y);
        if (!startedDrag && dist > 6) {
          startedDrag = true;
        }
        if (!startedDrag) return;

        const worldPt = clientToWorld(ev.clientX, ev.clientY);
        let resolvedSide: Side;
        if (startDoc.defaultLayout === 'horizontal-left') {
          resolvedSide = 'left';
        } else if (
          startDoc.defaultLayout === 'horizontal-right' ||
          startDoc.defaultLayout === 'vertical-down'
        ) {
          resolvedSide = 'right';
        } else if (fromNode.parentId === null) {
          resolvedSide =
            worldPt.x < fromLayout.x + fromLayout.width / 2 ? 'left' : 'right';
        } else {
          resolvedSide = preferredSide ?? fromLayout.side;
        }

        const nextDrag: BranchDragState = {
          fromNodeId,
          cursorWorld: worldPt,
          side: resolvedSide,
          color: previewColor,
          width: ghostDim.width,
          height: ghostDim.height,
        };
        latestDrag = nextDrag;
        setBranchDrag(nextDrag);
      };

      const onUp = () => {
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
        setBranchDrag(null);

        if (!startedDrag || !latestDrag) {
          handleQuickAddChild(fromNodeId, preferredSide);
          return;
        }

        if (startDoc.smartLayout !== false) {
          const isVertical = startDoc.defaultLayout === 'vertical-down';
          const existingOnSide = fromNode.children
            .map((cid, idx) => ({
              cid,
              idx,
              ln: layout.nodes[cid],
              n: startDoc.nodes[cid],
            }))
            .filter((item) => {
              if (!item.ln || !item.n) return false;
              if (
                fromNode.parentId === null &&
                startDoc.defaultLayout === 'horizontal-balanced'
              ) {
                return (item.n.side ?? item.ln.side) === latestDrag!.side;
              }
              return true;
            });

          let insertIndex: number | undefined;
          if (existingOnSide.length > 0) {
            const cursorCoord = isVertical
              ? latestDrag.cursorWorld.x
              : latestDrag.cursorWorld.y;
            const firstAfter = existingOnSide.find((item) => {
              const center = isVertical
                ? item.ln.x + item.ln.width / 2
                : item.ln.y + item.ln.height / 2;
              return cursorCoord < center;
            });
            insertIndex = firstAfter
              ? firstAfter.idx
              : existingOnSide[existingOnSide.length - 1].idx + 1;
          }

          addChild(
            fromNodeId,
            { title: 'New Topic', side: latestDrag.side },
            true,
            insertIndex,
          );
          return;
        }

        const createdId = addChild(
          fromNodeId,
          { title: 'New Topic', side: latestDrag.side },
          true,
        );
        if (createdId) {
          const postDoc = useMindStore.getState().document;
          const postLayout = computeLayout(postDoc, theme, { decoratorCounts });
          const natural = postLayout.nodes[createdId];
          if (natural) {
            const dx = Math.round(latestDrag.cursorWorld.x - (natural.x + natural.width / 2));
            const dy = Math.round(latestDrag.cursorWorld.y - (natural.y + natural.height / 2));
            if (Math.hypot(dx, dy) > 14) {
              updateNodeById(createdId, { manualOffset: { dx, dy } }, false);
            }
          }
        }
      };

      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
    },
    [
      renderLayout.nodes,
      layout.nodes,
      handleQuickAddChild,
      theme,
      clientToWorld,
      addChild,
      decoratorCounts,
      updateNodeById,
    ],
  );

  const handleDropFileOnCanvas = async (e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    try {
      const isBinary = file.name.toLowerCase().endsWith('.mindnode');
      const importedDoc = await parseImportedTextOrBuffer(
        file.name,
        isBinary ? { arrayBuffer: await file.arrayBuffer() } : { textContent: await file.text() },
      );
      setDocument(importedDoc, { filePath: null, resetHistory: true, dirty: true });
      pushToast(`Imported ${file.name}`, 'success');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Could not import dropped file', 'error');
    }
  };

  let branchDragPreview: PreviewBranchSpec | null = null;
  if (branchDrag) {
    const fromLayout = renderLayout.nodes[branchDrag.fromNodeId];
    const fromNode = doc.nodes[branchDrag.fromNodeId];
    if (fromLayout && fromNode) {
      const gx = branchDrag.cursorWorld.x - branchDrag.width / 2;
      const gy = branchDrag.cursorWorld.y - branchDrag.height / 2;
      const fromUnderline =
        fromLayout.depth > 0 && isUnderlineNode(doc, fromNode, fromLayout.depth);
      const toUnderline = doc.mapSkin === 'underline';
      let fromX: number;
      let fromY: number;
      let toX: number;
      let toY: number;
      let toEndX: number | undefined;

      if (doc.defaultLayout === 'vertical-down') {
        fromX = fromLayout.x + fromLayout.width / 2;
        fromY = fromLayout.y + fromLayout.height;
        toX = branchDrag.cursorWorld.x;
        toY = gy;
      } else {
        const rootInset = toUnderline ? 6 : 10;
        fromX =
          fromLayout.depth === 0
            ? branchDrag.side === 'right'
              ? fromLayout.x + fromLayout.width - rootInset
              : fromLayout.x + rootInset
            : branchDrag.side === 'right'
              ? fromLayout.x + fromLayout.width
              : fromLayout.x;
        fromY = fromUnderline
          ? fromLayout.y + fromLayout.height - UNDERLINE_STROKE_CENTER_INSET
          : fromLayout.y + fromLayout.height / 2;
        toX = branchDrag.side === 'right' ? gx : gx + branchDrag.width;
        toY = toUnderline
          ? gy + branchDrag.height - UNDERLINE_STROKE_CENTER_INSET
          : gy + branchDrag.height / 2;
        toEndX = toUnderline
          ? branchDrag.side === 'right'
            ? gx + branchDrag.width
            : gx
          : undefined;
      }

      branchDragPreview = {
        fromX,
        fromY,
        toX,
        toY,
        toEndX,
        depth: fromLayout.depth + 1,
        side: branchDrag.side,
        color: branchDrag.color,
        layoutMode: doc.defaultLayout,
        fromUnderline,
        toUnderline,
      };
    }
  }

  const connectingPreview =
    connectingFromNodeId && connectingCursorWorld && renderLayout.nodes[connectingFromNodeId]
      ? {
          from: renderLayout.nodes[connectingFromNodeId],
          toWorld: connectingCursorWorld,
        }
      : null;

  const noteNode = notePopoverNodeId ? doc.nodes[notePopoverNodeId] : undefined;
  const noteNodeLayout = notePopoverNodeId ? renderLayout.nodes[notePopoverNodeId] : undefined;

  const worldDraggingDirect = Boolean(
    activeDrag &&
      (activeDrag.isRoot ||
        (activeDrag.dropTarget.type === 'canvas' && doc.smartLayout === false)),
  );

  // Capture & clear subtle E-Ink afterimage ghosting on view transitions
  useEffect(() => {
    if (!einkSettings.ghosting || einkGhostNonce === 0) {
      setGhostSnapshot(null);
      lastGhostNonceRef.current = einkGhostNonce;
    } else if (einkGhostNonce !== lastGhostNonceRef.current) {
      lastGhostNonceRef.current = einkGhostNonce;
      if (lastLayoutForGhostRef.current) {
        setGhostSnapshot(lastLayoutForGhostRef.current);
      }
    }
    const branchPaths = renderLayout.branches.map((b) => computeBranchPath(b, doc.branchStyle).d);
    const nodeBoxes = Object.values(renderLayout.nodes)
      .filter((n) => !n.hidden)
      .map((n) => ({ x: n.x, y: n.y, w: n.width, h: n.height }));
    lastLayoutForGhostRef.current = { branchPaths, nodeBoxes };
  }, [einkSettings.ghosting, einkGhostNonce, renderLayout, doc.branchStyle]);

  const canShowSelectionOverlays =
    canvasMode === 'map' &&
    !editingNodeId &&
    !activeDrag &&
    !branchDrag &&
    !connectingFromNodeId &&
    !marquee &&
    !contextMenu &&
    !notePopoverNodeId;

  const singleSelectedId =
    selectedNodeIds.length === 1 && canShowSelectionOverlays ? selectedNodeIds[0] : null;

  const toolbarNodes: MindNode[] = canShowSelectionOverlays
    ? selectedNodeIds
        .map((id) => doc.nodes[id])
        .filter((n): n is MindNode => Boolean(n) && Boolean(renderLayout.nodes[n.id]) && !renderLayout.nodes[n.id].hidden)
    : [];

  let toolbarBox: FloatingToolbarBox | null = null;
  if (toolbarNodes.length > 0) {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const tn of toolbarNodes) {
      const ln = renderLayout.nodes[tn.id];
      if (!ln) continue;
      if (ln.x < minX) minX = ln.x;
      if (ln.y < minY) minY = ln.y;
      if (ln.x + ln.width > maxX) maxX = ln.x + ln.width;
      if (ln.y + ln.height > maxY) maxY = ln.y + ln.height;
    }
    if (Number.isFinite(minX)) {
      toolbarBox = {
        x: minX,
        y: minY,
        width: maxX - minX,
        height: maxY - minY,
        branchColor: renderLayout.nodes[toolbarNodes[0].id]?.branchColor ?? theme.accent,
      };
    }
  }

  const toolbarCanDelete = toolbarNodes.some(
    (n) => n.parentId !== null || doc.roots.length > 1,
  );

  const initialVp = pendingVpRef.current ?? useMindStore.getState().viewport;

  const viewportClassNames = [
    'mf-canvas-viewport',
    isPanning ? 'is-panning' : '',
    spacePressed && !isPanning ? 'is-space-pan' : '',
    connectingFromNodeId ? 'is-connecting' : '',
    canvasMode === 'draw' && !spacePressed ? 'is-draw-mode' : '',
    canvasMode === 'draw' && drawingTool === 'eraser' && !spacePressed ? 'is-eraser-mode' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div
      ref={containerRef}
      data-testid="mind-canvas"
      data-bg={doc.canvasBackground}
      data-canvas-mode={canvasMode}
      className={viewportClassNames}
      onMouseDown={handleCanvasMouseDown}
      onDoubleClick={canvasMode === 'map' ? handleCanvasDoubleClick : undefined}
      onContextMenu={(e) => {
        e.preventDefault();
        if (canvasMode === 'draw') return;
        setContextMenu({
          type: 'canvas',
          worldPoint: clientToWorld(e.clientX, e.clientY),
          x: e.clientX,
          y: e.clientY,
        });
      }}
      onDragOver={(e) => e.preventDefault()}
      onDrop={handleDropFileOnCanvas}
    >
      {einkSettings.paperGrain && <div className="mf-paper-grain" aria-hidden="true" />}

      <div
        ref={worldRef}
        className="mf-canvas-world"
        data-dragging={worldDraggingDirect ? 'true' : 'false'}
        style={{
          transform: `translate3d(${initialVp.x}px, ${initialVp.y}px, 0) scale(${initialVp.zoom})`,
        }}
      >
        {/* Subtle lingering e-ink ghosting afterimage */}
        {einkSettings.ghosting && ghostSnapshot && (
          <svg
            className="mf-svg-layer mf-eink-ghost"
            width="1"
            height="1"
            aria-hidden="true"
            data-testid="eink-ghost-layer"
          >
            {ghostSnapshot.branchPaths.map((d, i) => (
              <path key={`gb-${i}`} d={d} fill="none" stroke="var(--ink)" strokeWidth={1.6} />
            ))}
            {ghostSnapshot.nodeBoxes.map((b, i) => (
              <rect
                key={`gn-${i}`}
                x={b.x}
                y={b.y}
                width={b.w}
                height={b.h}
                fill="var(--ink)"
                fillOpacity={0.35}
                stroke="var(--ink)"
                strokeWidth={1}
              />
            ))}
          </svg>
        )}

        <BranchLayer
          branches={renderLayout.branches}
          branchStyle={doc.branchStyle}
          dimmedIds={dimmedIds}
          previewBranch={branchDragPreview}
          docId={doc.id}
        />

        <ConnectionLayer
          connections={doc.connections}
          layoutNodes={renderLayout.nodes}
          theme={theme}
          selectedConnectionId={selectedConnectionId}
          connectingPreview={connectingPreview}
          getZoom={getZoom}
          onSelectConnection={selectConnection}
          onContextMenuConnection={handleContextMenuConnection}
          onUpdateConnection={updateConnectionById}
          onBeginTransaction={beginTransaction}
          onCommitTransaction={commitTransaction}
        />

        {renderLayout.placeholderBox && (
          <div
            data-testid="drag-reflow-placeholder"
            className="mf-drag-placeholder"
            style={{
              left: renderLayout.placeholderBox.x,
              top: renderLayout.placeholderBox.y,
              width: renderLayout.placeholderBox.width,
              height: renderLayout.placeholderBox.height,
            }}
          />
        )}

        {collapsingGhosts.map((g) => (
          <div
            key={`collapse-ghost-${g.id}`}
            className={`mf-node ${doc.mapSkin && doc.mapSkin !== 'cards' ? 'uses-skin' : ''} mf-node-collapsing`}
            style={
              {
                '--nx': `${g.active ? g.toX : g.fromX}px`,
                '--ny': `${g.active ? g.toY : g.fromY}px`,
                width: g.width,
                minHeight: g.height,
                zIndex: 3,
                '--branch-color': g.color,
              } as React.CSSProperties
            }
          >
            <div className="mf-node-main">
              <div className="mf-node-title">{g.title}</div>
            </div>
            {g.isUnderline && <span className="mf-node-underline" aria-hidden="true" />}
          </div>
        ))}

        {Object.values(renderLayout.nodes).map((ln) => {
          if (ln.hidden) return null;
          const node = doc.nodes[ln.id];
          if (!node) return null;
          const dropState =
            activeDrag &&
            !activeDrag.isRoot &&
            activeDrag.dropTarget.type !== 'canvas' &&
            activeDrag.dropTarget.targetId === ln.id
              ? activeDrag.dropTarget.type
              : null;
          const bloomOffset = effectiveUnfoldOffsets[ln.id];
          const isUnfolding = Boolean(bloomOffset);
          const isDraggingSelf = Boolean(activeDrag?.subtreeIds.has(ln.id));

          return (
            <NodeItem
              key={ln.id}
              doc={doc}
              node={node}
              ln={ln}
              layoutMode={doc.defaultLayout}
              isSelected={canvasMode === 'map' && selectedSet.has(ln.id)}
              isSingleSelected={singleSelectedId === ln.id}
              isEditing={editingNodeId === ln.id}
              editingSelectAll={editingSelectAll}
              isDimmed={dimmedIds.has(ln.id)}
              isSearchMatch={searchMatchSet.has(ln.id)}
              isSpawning={newlySpawnedNodes.has(ln.id)}
              isDraggingSelf={isDraggingSelf}
              isUnfolding={isUnfolding}
              bloomOffset={bloomOffset}
              dropState={dropState}
              decorators={pluginSnap.decorators}
              onPointerDown={handleNodePointerDown}
              onDoubleClick={handleNodeDoubleClick}
              onContextMenu={handleNodeContextMenu}
              onLiveChangeTitle={updateEditingTitle}
              onFinishEdit={finishEditing}
              onFinishAndAddChild={handleFinishAndAddChild}
              onFinishAndAddSibling={handleFinishAndAddSibling}
              onCancelEdit={cancelEditing}
              onToggleTaskCompleted={cycleNodeTaskStatus}
              onToggleSubtreeTasks={toggleSubtreeTasksById}
              onToggleFold={toggleNodeFold}
              onQuickAddChild={handleQuickAddChild}
              onQuickAddPointerDown={handleQuickAddPointerDown}
              onResizeWidthPointerDown={handleResizeWidthPointerDown}
              onResetWidth={handleResetWidth}
              onOpenNotePopover={setNotePopoverNodeId}
            />
          );
        })}

        {/* World-space Freehand Pen & Paper Ink Layer */}
        <DrawingStrokesSvg
          strokes={doc.strokes ?? []}
          activeStroke={activeStroke}
          lassoPolygon={lassoPolygon}
          selectedStrokeIds={selectedStrokeIds}
          erasingStrokeIds={erasingStrokeIds}
          dragOffset={lassoDragOffset}
          theme={theme}
          einkSettings={einkSettings}
        />

        {branchDrag && (
          <div
            data-testid="branch-drag-preview"
            className={`mf-node ${doc.mapSkin && doc.mapSkin !== 'cards' ? 'uses-skin' : ''} mf-branch-drag-ghost`}
            style={
              {
                '--nx': `${branchDrag.cursorWorld.x - branchDrag.width / 2}px`,
                '--ny': `${branchDrag.cursorWorld.y - branchDrag.height / 2}px`,
                width: branchDrag.width,
                minHeight: branchDrag.height,
                fontSize: 13.5,
                fontWeight: 500,
                zIndex: 35,
                '--branch-color': branchDrag.color,
              } as React.CSSProperties
            }
          >
            <div className="mf-node-main">
              <div className="mf-node-title">New Topic</div>
            </div>
            {doc.mapSkin === 'underline' && doc.defaultLayout === 'vertical-down' && (
              <span className="mf-node-underline" aria-hidden="true" />
            )}
          </div>
        )}

        {marquee && (
          <div
            style={{
              position: 'absolute',
              left: Math.min(marquee.startX, marquee.endX),
              top: Math.min(marquee.startY, marquee.endY),
              width: Math.abs(marquee.endX - marquee.startX),
              height: Math.abs(marquee.endY - marquee.startY),
              background: 'color-mix(in srgb, var(--ink) 8%, transparent)',
              border: '1px dashed var(--ink)',
              pointerEvents: 'none',
              zIndex: 30,
            }}
          />
        )}
      </div>

      {/* Interactive pointer capture overlay when in Draw mode */}
      <DrawingInteractionOverlay
        active={canvasMode === 'draw' && !spacePressed}
        containerRef={containerRef}
        containerSize={containerSize}
        clientToWorld={clientToWorld}
        getZoom={getZoom}
        theme={theme}
        einkSettings={einkSettings}
        onActiveStrokeChange={setActiveStroke}
        onLassoPolygonChange={setLassoPolygon}
        onErasingIdsChange={setErasingStrokeIds}
        onDragOffsetChange={setLassoDragOffset}
      />

      {/* reMarkable-style docked vertical Pen Rail */}
      <DrawingToolbar />

      <CanvasHudOverlays
        containerRef={containerRef}
        containerSize={containerSize}
        layout={layout}
        toolbarNodes={toolbarNodes}
        toolbarBox={toolbarBox}
        toolbarCanDelete={toolbarCanDelete}
        noteNode={noteNode}
        noteNodeLayout={noteNodeLayout}
        minimapOpen={minimapOpen}
        isConnecting={Boolean(connectingFromNodeId)}
        onCancelCameraAnim={cancelCameraAnim}
        onAnimateViewportTo={animateViewportTo}
        onFitToScreen={handleHudFitToScreen}
        onSetBranchColor={handleHudSetBranchColor}
        onSetShape={handleHudSetShape}
        onAddChild={handleHudAddChild}
        onToggleTask={handleHudToggleTask}
        onOpenNote={setNotePopoverNodeId}
        onToggleFold={toggleNodeFold}
        onStartConnect={startConnecting}
        onDelete={handleHudDelete}
        onReorganize={reorganizeLayout}
        onZoomBy={zoomBy}
        onShowShortcuts={handleHudShowShortcuts}
        onPanToWorld={handleHudPanToWorld}
        onCloseMinimap={handleHudCloseMinimap}
        onSaveNotes={handleHudSaveNotes}
        onCloseNote={handleHudCloseNote}
      />

      {contextMenu && (
        <ContextMenu
          target={contextMenu}
          doc={doc}
          selectedNodeIds={selectedNodeIds}
          nodeActions={pluginSnap.nodeActions}
          onClose={() => setContextMenu(null)}
          onAddChild={(nid) => addChild(nid, { title: 'New Topic' }, true)}
          onAddSibling={(nid) => addSibling(nid, { title: 'New Topic' }, true)}
          onEditNote={(nid) => setNotePopoverNodeId(nid)}
          onToggleTask={(nid) => toggleNodeTask(nid)}
          onToggleFold={(nid) => toggleNodeFold(nid)}
          onStartConnection={(nid) => startConnecting(nid)}
          onDetachRoot={(nid) => detachAsRoot(nid, { x: 420, y: 260 })}
          onDuplicate={duplicateSelected}
          onSortChildren={sortNodeChildren}
          onDeleteNode={(nid, reparentChildren) => deleteNodeIds([nid], reparentChildren)}
          onDeleteConnection={deleteConnectionById}
          onAddRootAt={(pt) => addRoot(pt, { title: 'Central Topic' }, true)}
          onFitToScreen={() => fitToScreen(false)}
          onReorganize={reorganizeLayout}
        />
      )}
    </div>
  );
};
