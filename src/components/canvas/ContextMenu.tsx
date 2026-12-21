import React, { useEffect } from 'react';
import { MindDocument } from '../../model/types';
import { pluginRegistry } from '../../plugins/registry';
import { PluginNodeAction } from '../../plugins/types';

export type ContextMenuTarget =
  | { type: 'node'; nodeId: string; x: number; y: number }
  | { type: 'connection'; connectionId: string; x: number; y: number }
  | { type: 'canvas'; worldPoint: { x: number; y: number }; x: number; y: number };

interface ContextMenuProps {
  target: ContextMenuTarget;
  doc: MindDocument;
  selectedNodeIds: string[];
  nodeActions: (PluginNodeAction & { pluginId: string })[];
  onClose: () => void;
  onAddChild: (nodeId: string) => void;
  onAddSibling: (nodeId: string) => void;
  onEditNote: (nodeId: string) => void;
  onToggleTask: (nodeId: string) => void;
  onToggleFold: (nodeId: string) => void;
  onStartConnection: (nodeId: string) => void;
  onDetachRoot: (nodeId: string) => void;
  onDuplicate: () => void;
  onSortChildren: (nodeId: string) => void;
  onDeleteNode: (nodeId: string, reparentChildren: boolean) => void;
  onDeleteConnection: (connectionId: string) => void;
  onAddRootAt: (worldPoint: { x: number; y: number }) => void;
  onFitToScreen: () => void;
  onReorganize: () => void;
}

export const ContextMenu: React.FC<ContextMenuProps> = ({
  target,
  doc,
  selectedNodeIds,
  nodeActions,
  onClose,
  onAddChild,
  onAddSibling,
  onEditNote,
  onToggleTask,
  onToggleFold,
  onStartConnection,
  onDetachRoot,
  onDuplicate,
  onSortChildren,
  onDeleteNode,
  onDeleteConnection,
  onAddRootAt,
  onFitToScreen,
  onReorganize,
}) => {
  useEffect(() => {
    const close = () => onClose();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('mousedown', close);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', close);
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  const left = Math.min(target.x, window.innerWidth - 240);
  const top = Math.min(target.y, window.innerHeight - 360);

  if (target.type === 'connection') {
    return (
      <div
        className="mf-dropdown"
        style={{ left, top, position: 'fixed' }}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          className="mf-menu-item is-danger"
          onClick={() => {
            onDeleteConnection(target.connectionId);
            onClose();
          }}
        >
          <span>Delete Connection</span>
          <kbd className="kbd">⌫</kbd>
        </button>
      </div>
    );
  }

  if (target.type === 'canvas') {
    return (
      <div
        className="mf-dropdown"
        style={{ left, top, position: 'fixed' }}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          className="mf-menu-item"
          onClick={() => {
            onAddRootAt(target.worldPoint);
            onClose();
          }}
        >
          <span>New Central Topic Here</span>
        </button>
        <button
          type="button"
          className="mf-menu-item"
          onClick={() => {
            onReorganize();
            onClose();
          }}
        >
          <span>Reorganize Layout</span>
          <kbd className="kbd">⌘⌥L</kbd>
        </button>
        <button
          type="button"
          className="mf-menu-item"
          onClick={() => {
            onFitToScreen();
            onClose();
          }}
        >
          <span>Fit Map to Screen</span>
          <kbd className="kbd">⌘0</kbd>
        </button>
      </div>
    );
  }

  const node = doc.nodes[target.nodeId];
  if (!node) return null;

  const activeIds =
    selectedNodeIds.includes(node.id) ? selectedNodeIds : [node.id];

  const matchingPluginActions = nodeActions.filter(
    (act) => !act.when || act.when(node, doc),
  );

  return (
    <div
      className="mf-dropdown"
      data-testid="node-context-menu"
      style={{ left, top, position: 'fixed', minWidth: 230 }}
      onMouseDown={(e) => e.stopPropagation()}
    >
      <button
        type="button"
        className="mf-menu-item"
        onClick={() => {
          onAddChild(node.id);
          onClose();
        }}
      >
        <span>Add Child Node</span>
        <kbd className="kbd">Tab</kbd>
      </button>
      <button
        type="button"
        className="mf-menu-item"
        onClick={() => {
          onAddSibling(node.id);
          onClose();
        }}
      >
        <span>Add Sibling Node</span>
        <kbd className="kbd">⏎</kbd>
      </button>
      <button
        type="button"
        className="mf-menu-item"
        onClick={() => {
          onEditNote(node.id);
          onClose();
        }}
      >
        <span>{node.notes ? 'Edit Note' : 'Add Note'}</span>
      </button>
      <button
        type="button"
        className="mf-menu-item"
        onClick={() => {
          onToggleTask(node.id);
          onClose();
        }}
      >
        <span>{node.task?.enabled ? 'Remove Task Checkbox' : 'Make Task'}</span>
        <kbd className="kbd">⌘T</kbd>
      </button>
      {node.children.length > 0 && (
        <button
          type="button"
          className="mf-menu-item"
          onClick={() => {
            onToggleFold(node.id);
            onClose();
          }}
        >
          <span>{node.folded ? 'Unfold Branch' : 'Fold Branch'}</span>
          <kbd className="kbd">⌘.</kbd>
        </button>
      )}
      <button
        type="button"
        className="mf-menu-item"
        onClick={() => {
          onStartConnection(node.id);
          onClose();
        }}
      >
        <span>Add Cross-Connection</span>
        <kbd className="kbd">⌘L</kbd>
      </button>

      <div className="mf-menu-sep" />

      {node.parentId !== null && (
        <button
          type="button"
          className="mf-menu-item"
          onClick={() => {
            onDetachRoot(node.id);
            onClose();
          }}
        >
          <span>Detach as Floating Root</span>
        </button>
      )}
      <button
        type="button"
        className="mf-menu-item"
        onClick={() => {
          onDuplicate();
          onClose();
        }}
      >
        <span>Duplicate Subtree</span>
        <kbd className="kbd">⌘D</kbd>
      </button>
      {node.children.length > 1 && (
        <button
          type="button"
          className="mf-menu-item"
          onClick={() => {
            onSortChildren(node.id);
            onClose();
          }}
        >
          <span>Sort Children A–Z</span>
        </button>
      )}

      {matchingPluginActions.length > 0 && (
        <>
          <div className="mf-menu-sep" />
          {matchingPluginActions.map((act) => (
            <button
              key={`${act.pluginId}:${act.id}`}
              type="button"
              className="mf-menu-item"
              onClick={() => {
                void act.run(activeIds, pluginRegistry.getContext());
                onClose();
              }}
            >
              <span>{act.label}</span>
            </button>
          ))}
        </>
      )}

      <div className="mf-menu-sep" />

      {node.children.length > 0 && (
        <button
          type="button"
          className="mf-menu-item"
          onClick={() => {
            onDeleteNode(node.id, true);
            onClose();
          }}
        >
          <span>Delete Node (Keep Children)</span>
        </button>
      )}
      <button
        type="button"
        className="mf-menu-item is-danger"
        onClick={() => {
          onDeleteNode(node.id, false);
          onClose();
        }}
      >
        <span>Delete</span>
        <kbd className="kbd">⌫</kbd>
      </button>
    </div>
  );
};
