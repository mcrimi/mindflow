import React, { useEffect, useMemo, useRef, useState } from 'react';
import { MindCanvas } from './components/canvas/MindCanvas';
import { EInkSettingsPopover } from './components/chrome/EInkSettingsPopover';
import { StatusBar } from './components/chrome/StatusBar';
import { TitleBar } from './components/chrome/TitleBar';
import { ToastHost } from './components/chrome/ToastHost';
import { InspectorPanel } from './components/inspector/InspectorPanel';
import { CommandPalette } from './components/modals/CommandPalette';
import { QuickEntryModal } from './components/modals/QuickEntryModal';
import { SearchBar } from './components/modals/SearchBar';
import { ShortcutsModal } from './components/modals/ShortcutsModal';
import { UpdateModal } from './components/modals/UpdateModal';
import { OutlineSidebar } from './components/sidebar/OutlineSidebar';
import { usePluginSnapshot } from './hooks/usePluginSnapshot';
import { getDesktopBridge } from './io/platform';
import { deserializeDocument } from './io/serializer';
import { computeLayout } from './layout/engine';
import { NavDirection, findSpatialNeighbor } from './layout/navigation';
import { getThemeById } from './model/defaults';
import { registerBuiltinPlugins, reloadDiskPluginsFromDesktop } from './plugins/builtinExamples';
import { pluginRegistry } from './plugins/registry';
import { useMindStore } from './store/useMindStore';
import { themeToCssVariables } from './styles/themeVars';
import { exportMapAction, importMapAction, openMapAction, saveMapAction } from './utils/fileActions';
import {
  clearRecoveryState,
  flushRecoverySnapshot,
  flushRecoverySnapshotOnUnload,
  restoreRecoveryOnStartup,
} from './utils/recovery';

registerBuiltinPlugins();

function matchesKeyCombo(e: KeyboardEvent, combo: string): boolean {
  const parts = combo.split('+').map((p) => p.trim().toLowerCase());
  const keyPart = parts[parts.length - 1];
  const needsMod = parts.includes('mod') || parts.includes('cmdorctrl');
  const needsAlt = parts.includes('alt') || parts.includes('option');
  const needsShift = parts.includes('shift');

  const hasMod = e.metaKey || e.ctrlKey;
  if (needsMod !== hasMod) return false;
  if (needsAlt !== e.altKey) return false;
  if (needsShift !== e.shiftKey) return false;

  return e.key.toLowerCase() === keyPart;
}

export const App: React.FC = () => {
  const pluginSnap = usePluginSnapshot();
  const doc = useMindStore((s) => s.document);
  const filePath = useMindStore((s) => s.filePath);
  const isDirty = useMindStore((s) => s.isDirty);
  const leftSidebarOpen = useMindStore((s) => s.leftSidebarOpen);
  const rightInspectorOpen = useMindStore((s) => s.rightInspectorOpen);
  const motionMode = useMindStore((s) => s.motionMode);
  const einkSettings = useMindStore((s) => s.einkSettings);
  const einkFlashNonce = useMindStore((s) => s.einkFlashNonce);
  const [recoveryReady, setRecoveryReady] = useState(false);
  const [activeFlashKey, setActiveFlashKey] = useState<number | null>(null);
  const wasDirtyRef = useRef(false);

  const theme = useMemo(
    () => getThemeById(doc.themeId, pluginSnap.themes),
    [doc.themeId, pluginSnap.themes],
  );

  // Authentic brief e-ink waveform negative refresh flash
  useEffect(() => {
    if (einkFlashNonce <= 0) return;
    setActiveFlashKey(einkFlashNonce);
    const timer = window.setTimeout(() => {
      setActiveFlashKey((curr) => (curr === einkFlashNonce ? null : curr));
    }, 220);
    return () => window.clearTimeout(timer);
  }, [einkFlashNonce]);

  // Restore any unsaved draft or pre-update session on startup
  useEffect(() => {
    let active = true;
    void restoreRecoveryOnStartup()
      .catch(() => {})
      .finally(() => {
        if (active) {
          wasDirtyRef.current = useMindStore.getState().isDirty;
          setRecoveryReady(true);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  // Debounced temp autosave for unsaved work + beforeunload flush
  useEffect(() => {
    if (!recoveryReady) return;
    if (isDirty) {
      wasDirtyRef.current = true;
      const timer = window.setTimeout(() => {
        void flushRecoverySnapshot('autosave');
      }, 650);
      return () => window.clearTimeout(timer);
    }
    if (wasDirtyRef.current) {
      wasDirtyRef.current = false;
      void clearRecoveryState();
    }
  }, [recoveryReady, doc, isDirty, filePath]);

  useEffect(() => {
    const onBeforeUnload = () => {
      flushRecoverySnapshotOnUnload();
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, []);

  // Sync window title & Electron disk plugins on startup
  useEffect(() => {
    const bridge = getDesktopBridge();
    if (!bridge) return;

    void reloadDiskPluginsFromDesktop();
    void bridge.updater
      ?.check()
      .then((res) => {
        if (res?.ok && res.behindCount > 0) {
          useMindStore.getState().setUpdateAvailableCount(res.behindCount);
        }
      })
      .catch(() => {
        /* ignore offline/non-git startup checks */
      });

    const unsubMenu = bridge.onMenuAction((action) => {
      const s = useMindStore.getState();
      const targetId = s.selectedNodeIds[0] ?? s.document.roots[0];
      switch (action) {
        case 'file:new':
          s.newDocument();
          break;
        case 'file:open':
          void openMapAction();
          break;
        case 'file:save':
          void saveMapAction(false);
          break;
        case 'file:save-as':
          void saveMapAction(true);
          break;
        case 'file:import':
          void importMapAction();
          break;
        case 'file:export-markdown':
          void exportMapAction('markdown');
          break;
        case 'file:export-opml':
          void exportMapAction('opml');
          break;
        case 'file:export-svg':
          void exportMapAction('svg');
          break;
        case 'file:export-png':
          void exportMapAction('png');
          break;
        case 'file:export-pdf':
          void exportMapAction('pdf');
          break;
        case 'edit:undo':
          s.undo();
          break;
        case 'edit:redo':
          s.redo();
          break;
        case 'edit:find':
          s.setSearchOpen(true);
          break;
        case 'node:add-child':
          if (targetId) s.addChild(targetId, { title: 'New Topic' }, true);
          break;
        case 'node:add-sibling':
          if (targetId) s.addSibling(targetId, { title: 'New Topic' }, true);
          break;
        case 'node:toggle-task':
          if (s.selectedNodeIds.length > 1) {
            s.toggleNodesTask(s.selectedNodeIds);
          } else if (targetId) {
            s.toggleNodeTask(targetId);
          }
          break;
        case 'node:toggle-fold':
          if (targetId) s.toggleNodeFold(targetId);
          break;
        case 'node:connect':
          if (targetId) s.startConnecting(targetId);
          break;
        case 'view:reorganize':
          s.reorganizeLayout();
          break;
        case 'view:command-palette':
          s.setCommandPaletteOpen(true);
          break;
        case 'view:quick-entry':
          s.setQuickEntryOpen(true);
          break;
        case 'view:focus-mode':
          s.toggleFocusMode();
          break;
        case 'view:toggle-sidebar':
          s.toggleLeftSidebar();
          break;
        case 'view:toggle-inspector':
          s.toggleRightInspector();
          break;
        case 'view:zoom-in':
          s.zoomBy(0.12);
          break;
        case 'view:zoom-out':
          s.zoomBy(-0.12);
          break;
        case 'view:fit':
          window.dispatchEvent(new Event('mindflow:fit-to-screen'));
          break;
        case 'plugins:reload':
          void reloadDiskPluginsFromDesktop().then((n) =>
            s.pushToast(`Reloaded ${n} disk plugin(s)`, 'success'),
          );
          break;
        case 'app:check-updates':
          s.setUpdateModalOpen(true);
          break;
      }
    });

    const unsubOpenOS = bridge.onOpenFileFromOS((payload) => {
      try {
        const opened = deserializeDocument(payload.content);
        useMindStore.getState().setDocument(opened, {
          filePath: payload.filePath,
          resetHistory: true,
          dirty: false,
        });
        void clearRecoveryState();
      } catch (err) {
        useMindStore
          .getState()
          .pushToast(err instanceof Error ? err.message : 'Failed to open file', 'error');
      }
    });

    return () => {
      unsubMenu();
      unsubOpenOS();
    };
  }, []);

  useEffect(() => {
    const titleStr = `${doc.title}${isDirty ? ' •' : ''} — MindFlow`;
    document.title = titleStr;
    void getDesktopBridge()?.setWindowTitle(titleStr);
  }, [doc.title, isDirty]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const s = useMindStore.getState();
      const mod = e.metaKey || e.ctrlKey;
      const targetEl = e.target as HTMLElement | null;
      const inTextInput =
        targetEl instanceof HTMLInputElement ||
        targetEl instanceof HTMLTextAreaElement ||
        targetEl instanceof HTMLSelectElement ||
        targetEl?.isContentEditable;

      // Global Cmd/Ctrl shortcuts always active
      if (mod) {
        const key = e.key.toLowerCase();
        if (key === 'k') {
          e.preventDefault();
          s.setCommandPaletteOpen(!s.commandPaletteOpen);
          return;
        }
        if (key === 'e' && e.shiftKey) {
          e.preventDefault();
          s.setQuickEntryOpen(!s.quickEntryOpen);
          return;
        }
        if (key === 'f' && e.shiftKey) {
          e.preventDefault();
          s.toggleFocusMode();
          return;
        }
        if (key === 'f' && !e.shiftKey) {
          e.preventDefault();
          s.setSearchOpen(true);
          return;
        }
        if (e.key === '1' && e.shiftKey) {
          e.preventDefault();
          s.toggleLeftSidebar();
          return;
        }
        if (e.key === '2' && e.shiftKey) {
          e.preventDefault();
          s.toggleRightInspector();
          return;
        }
        if (key === 's') {
          e.preventDefault();
          void saveMapAction(e.shiftKey);
          return;
        }
        if (key === 'o') {
          e.preventDefault();
          void openMapAction();
          return;
        }
        if (key === 'n') {
          e.preventDefault();
          s.newDocument();
          return;
        }
        if (key === '0') {
          e.preventDefault();
          window.dispatchEvent(new Event('mindflow:fit-to-screen'));
          return;
        }
        if (key === '=' || key === '+') {
          e.preventDefault();
          s.zoomBy(0.12);
          return;
        }
        if (key === '-') {
          e.preventDefault();
          s.zoomBy(-0.12);
          return;
        }
        if (key === 'l' && e.altKey) {
          e.preventDefault();
          s.reorganizeLayout();
          return;
        }
      }

      // Plugin keybindings
      for (const kb of pluginRegistry.getSnapshot().keybindings) {
        if (matchesKeyCombo(e, kb.keys)) {
          e.preventDefault();
          void kb.run(pluginRegistry.getContext());
          return;
        }
      }

      if (inTextInput) return;

      if (mod) {
        const key = e.key.toLowerCase();
        if (key === 'z' && !e.shiftKey) {
          e.preventDefault();
          s.undo();
          return;
        }
        if ((key === 'z' && e.shiftKey) || key === 'y') {
          e.preventDefault();
          s.redo();
          return;
        }
        if (key === 't') {
          e.preventDefault();
          if (s.selectedNodeIds.length > 1) {
            s.toggleNodesTask(s.selectedNodeIds);
          } else {
            const nid = s.selectedNodeIds[0];
            if (nid) s.toggleNodeTask(nid);
          }
          return;
        }
        if (e.key === '.') {
          e.preventDefault();
          const nid = s.selectedNodeIds[0];
          if (nid) s.toggleNodeFold(nid);
          return;
        }
        if (key === 'l' && !e.altKey) {
          e.preventDefault();
          const nid = s.selectedNodeIds[0];
          if (nid) s.startConnecting(nid);
          return;
        }
        if (key === 'd' && e.shiftKey) {
          e.preventDefault();
          s.setCanvasMode(s.canvasMode === 'draw' ? 'map' : 'draw');
          return;
        }
        if (key === 'm' && e.shiftKey) {
          e.preventDefault();
          s.toggleMinimap();
          return;
        }
        if (key === 'd') {
          e.preventDefault();
          if (s.canvasMode === 'draw' && s.selectedStrokeIds.length > 0) {
            s.duplicateStrokes(s.selectedStrokeIds);
          } else {
            s.duplicateSelected();
          }
          return;
        }
        if (key === 'c') {
          e.preventDefault();
          void s.copySelected();
          return;
        }
        if (key === 'x') {
          e.preventDefault();
          void s.cutSelected();
          return;
        }
        if (key === 'v') {
          e.preventDefault();
          if (navigator?.clipboard?.readText) {
            navigator.clipboard
              .readText()
              .then((txt) => s.pasteIntoSelected(txt))
              .catch(() => s.pasteIntoSelected());
          } else {
            s.pasteIntoSelected();
          }
          return;
        }
        return;
      }

      if (e.key === '?') {
        e.preventDefault();
        s.setShortcutsOpen(!s.shortcutsOpen);
        return;
      }

      if (e.key === 'Escape') {
        if (s.einkSettingsOpen) {
          s.setEInkSettingsOpen(false);
        } else if (s.connectingFromNodeId) {
          s.cancelConnecting();
        } else if (s.notePopoverNodeId) {
          s.setNotePopoverNodeId(null);
        } else if (s.searchOpen) {
          s.setSearchOpen(false);
        } else if (s.shortcutsOpen) {
          s.setShortcutsOpen(false);
        } else if (s.canvasMode === 'draw') {
          if (s.selectedStrokeIds.length > 0) {
            s.selectStrokes([]);
          } else {
            s.setCanvasMode('map');
          }
        } else {
          s.clearSelection();
        }
        return;
      }

      const modalOpen =
        s.commandPaletteOpen ||
        s.quickEntryOpen ||
        s.shortcutsOpen ||
        s.updateModalOpen ||
        s.searchOpen;

      // Dedicated single-key Pen & Paper shortcuts while in Draw mode
      if (s.canvasMode === 'draw' && !modalOpen && !e.metaKey && !e.ctrlKey && !e.altKey) {
        const lower = e.key.toLowerCase();
        if (e.key === 'Backspace' || e.key === 'Delete') {
          if (s.selectedStrokeIds.length > 0) {
            e.preventDefault();
            s.deleteStrokes(s.selectedStrokeIds, true);
          }
          return;
        }
        if (lower === 'v' || lower === 'd') {
          e.preventDefault();
          s.setCanvasMode('map');
          return;
        }
        if (lower === 'p') {
          e.preventDefault();
          s.setDrawingTool('fountain');
          return;
        }
        if (lower === 'n') {
          e.preventDefault();
          s.setDrawingTool('fineliner');
          return;
        }
        if (lower === 'c') {
          e.preventDefault();
          s.setDrawingTool('pencil');
          return;
        }
        if (lower === 'h') {
          e.preventDefault();
          s.setDrawingTool('highlighter');
          return;
        }
        if (lower === 'l') {
          e.preventDefault();
          s.setDrawingTool('arrow');
          return;
        }
        if (lower === 's') {
          e.preventDefault();
          s.setDrawingTool('lasso');
          return;
        }
        if (lower === 'e') {
          e.preventDefault();
          s.setDrawingTool('eraser');
          return;
        }
        return;
      }

      const activeId = s.selectedNodeIds[0];
      if (!activeId) {
        // When no node is selected on blank paper, single-key shortcuts enter Draw tools cleanly
        if (!modalOpen && !e.metaKey && !e.ctrlKey && !e.altKey) {
          const lower = e.key.toLowerCase();
          if (lower === 'd') {
            e.preventDefault();
            s.setCanvasMode('draw');
          } else if (lower === 'p') {
            e.preventDefault();
            s.setDrawingTool('fountain');
          } else if (lower === 'n') {
            e.preventDefault();
            s.setDrawingTool('fineliner');
          } else if (lower === 'c') {
            e.preventDefault();
            s.setDrawingTool('pencil');
          } else if (lower === 'h') {
            e.preventDefault();
            s.setDrawingTool('highlighter');
          } else if (lower === 's') {
            e.preventDefault();
            s.setDrawingTool('lasso');
          } else if (lower === 'e') {
            e.preventDefault();
            s.setDrawingTool('eraser');
          }
        }
        return;
      }

      if (e.key === 'Tab') {
        e.preventDefault();
        s.addChild(activeId, { title: 'New Topic' }, true);
        return;
      }

      if (e.key === 'Enter') {
        e.preventDefault();
        s.addSibling(activeId, { title: 'New Topic' }, true, e.shiftKey ? 'before' : 'after');
        return;
      }

      if (e.key === 'F2') {
        e.preventDefault();
        s.startEditing(activeId);
        return;
      }

      if (e.key === 'Backspace' || e.key === 'Delete') {
        e.preventDefault();
        s.deleteSelected(e.shiftKey);
        return;
      }

      if (
        e.key === 'ArrowUp' ||
        e.key === 'ArrowDown' ||
        e.key === 'ArrowLeft' ||
        e.key === 'ArrowRight'
      ) {
        e.preventDefault();

        // Alt+Arrows: reorder sibling or flip top-level branch side
        if (e.altKey) {
          const isVert = s.document.defaultLayout === 'vertical-down';
          if (isVert) {
            if (e.key === 'ArrowLeft') s.moveSelectedSibling(-1);
            else if (e.key === 'ArrowRight') s.moveSelectedSibling(1);
          } else {
            if (e.key === 'ArrowUp') s.moveSelectedSibling(-1);
            else if (e.key === 'ArrowDown') s.moveSelectedSibling(1);
            else if (e.key === 'ArrowLeft') s.flipSelectedBranchSide('left');
            else if (e.key === 'ArrowRight') s.flipSelectedBranchSide('right');
          }
          return;
        }

        const dirMap: Record<string, NavDirection> = {
          ArrowUp: 'up',
          ArrowDown: 'down',
          ArrowLeft: 'left',
          ArrowRight: 'right',
        };
        const dir = dirMap[e.key];
        const currentTheme = getThemeById(
          s.document.themeId,
          pluginRegistry.getThemes(),
        );
        const layout = computeLayout(s.document, currentTheme);

        // Auto-unfold folded branch when pressing forward arrow into its children
        const activeNode = s.document.nodes[activeId];
        const activeLayout = layout.nodes[activeId];
        if (activeNode?.folded && activeNode.children.length > 0 && activeLayout) {
          const isVert = s.document.defaultLayout === 'vertical-down';
          const isForward = isVert
            ? dir === 'down'
            : activeNode.parentId === null
              ? dir === 'right' || dir === 'left'
              : (activeLayout.side === 'right' && dir === 'right') ||
                (activeLayout.side === 'left' && dir === 'left');
          if (isForward) {
            s.toggleNodeFold(activeId, false);
            const nextDoc = useMindStore.getState().document;
            const nextLayout = computeLayout(nextDoc, currentTheme);
            const unfoldedTarget = findSpatialNeighbor(
              nextDoc,
              nextLayout,
              activeId,
              dir,
              { lastVisitedChildByParent: useMindStore.getState().lastVisitedChildByParent },
            );
            if (unfoldedTarget) {
              s.selectNodes([unfoldedTarget]);
              window.dispatchEvent(
                new CustomEvent('mindflow:ensure-visible', {
                  detail: { nodeId: unfoldedTarget },
                }),
              );
            }
            return;
          }
        }

        const neighbor = findSpatialNeighbor(
          s.document,
          layout,
          activeId,
          dir,
          { lastVisitedChildByParent: s.lastVisitedChildByParent },
        );
        if (neighbor) {
          s.selectNodes([neighbor]);
          window.dispatchEvent(
            new CustomEvent('mindflow:ensure-visible', { detail: { nodeId: neighbor } }),
          );
        }
        return;
      }

      // Type-to-edit: start typing directly on a single selected node
      if (
        s.selectedNodeIds.length === 1 &&
        !s.commandPaletteOpen &&
        !s.quickEntryOpen &&
        !s.shortcutsOpen &&
        !s.updateModalOpen &&
        !s.searchOpen &&
        !s.einkSettingsOpen &&
        !s.connectingFromNodeId &&
        e.key.length === 1 &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey &&
        e.key !== '?'
      ) {
        if (s.editingNodeId === activeId) {
          e.preventDefault();
          const currTitle = s.document.nodes[activeId]?.title ?? '';
          s.updateEditingTitle(activeId, currTitle + e.key);
          return;
        }
        if (e.key !== ' ') {
          e.preventDefault();
          s.startEditing(activeId, e.key);
          return;
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <div
      className="mf-app"
      data-theme={theme.id}
      data-mode={theme.mode}
      data-skin={doc.mapSkin ?? 'cards'}
      data-motion={motionMode}
      data-editorial-red={einkSettings.editorialAccent ? 'on' : 'off'}
      style={themeToCssVariables(theme, doc.fontPreset, einkSettings)}
    >
      <TitleBar />
      <main className="mf-workspace">
        {leftSidebarOpen && <OutlineSidebar />}
        <div style={{ flex: 1, minWidth: 0, position: 'relative', display: 'flex' }}>
          <MindCanvas />
          <SearchBar />
        </div>
        {rightInspectorOpen && <InspectorPanel />}
      </main>
      <StatusBar />

      <EInkSettingsPopover />
      <CommandPalette />
      <QuickEntryModal />
      <ShortcutsModal />
      <UpdateModal />
      <ToastHost />

      {activeFlashKey !== null && (
        <div
          key={activeFlashKey}
          className="mf-eink-flash"
          data-testid="eink-flash-overlay"
          aria-hidden="true"
        />
      )}
    </div>
  );
};
