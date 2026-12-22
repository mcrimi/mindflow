import React, { useLayoutEffect, useRef } from 'react';
import { ChevronLeft, ChevronRight, FileText, Plus } from 'lucide-react';
import { LayoutNode } from '../../layout/engine';
import { getFontPresetById } from '../../model/defaults';
import { computeDescendantCount, computeTaskProgress, getTaskStatus } from '../../model/graph';
import { LayoutMode, MindDocument, MindNode, Side } from '../../model/types';
import { NodeBadge, PluginNodeDecorator } from '../../plugins/types';
import { renderInlineMarkdown } from '../../utils/markdownInline';
import { TaskCheckbox } from './TaskCheckbox';
import { TaskProgressIndicator } from './TaskProgressIndicator';

interface NodeItemProps {
  doc: MindDocument;
  node: MindNode;
  ln: LayoutNode;
  layoutMode: LayoutMode;
  isSelected: boolean;
  isSingleSelected?: boolean;
  isEditing: boolean;
  editingSelectAll?: boolean;
  isDimmed: boolean;
  isSearchMatch: boolean;
  isSpawning?: boolean;
  isDraggingSelf?: boolean;
  isUnfolding?: boolean;
  bloomOffset?: { dx: number; dy: number };
  dropState?: 'inside' | 'before' | 'after' | null;
  decorators: (PluginNodeDecorator & { pluginId: string })[];
  onPointerDown: (e: React.MouseEvent, nodeId: string) => void;
  onDoubleClick: (e: React.MouseEvent, nodeId: string) => void;
  onContextMenu: (e: React.MouseEvent, nodeId: string) => void;
  onLiveChangeTitle: (nodeId: string, title: string) => void;
  onFinishEdit: () => void;
  onFinishAndAddChild: (nodeId: string) => void;
  onFinishAndAddSibling?: (nodeId: string) => void;
  onCancelEdit: () => void;
  onToggleTaskCompleted: (nodeId: string) => void;
  onToggleSubtreeTasks?: (nodeId: string) => void;
  onToggleFold: (nodeId: string) => void;
  onQuickAddChild: (nodeId: string, preferredSide?: Side) => void;
  onQuickAddPointerDown?: (e: React.MouseEvent, nodeId: string, preferredSide?: Side) => void;
  onResizeWidthPointerDown?: (e: React.MouseEvent, nodeId: string, side: Side) => void;
  onResetWidth?: (nodeId: string) => void;
  onOpenNotePopover: (nodeId: string) => void;
}

export const NodeItem: React.FC<NodeItemProps> = React.memo(
  ({
    doc,
    node,
    ln,
    layoutMode,
    isSelected,
    isSingleSelected = false,
    isEditing,
    editingSelectAll = true,
    isDimmed,
    isSearchMatch,
    isSpawning = false,
    isDraggingSelf = false,
    isUnfolding = false,
    bloomOffset,
    dropState,
    decorators,
    onPointerDown,
    onDoubleClick,
    onContextMenu,
    onLiveChangeTitle,
    onFinishEdit,
    onFinishAndAddChild,
    onFinishAndAddSibling,
    onCancelEdit,
    onToggleTaskCompleted,
    onToggleSubtreeTasks,
    onToggleFold,
    onQuickAddChild,
    onQuickAddPointerDown,
    onResizeWidthPointerDown,
    onResetWidth,
    onOpenNotePopover,
  }) => {
    const editorRef = useRef<HTMLTextAreaElement | null>(null);
    const quickAddPointerRef = useRef<Side | 'default' | null>(null);

    useLayoutEffect(() => {
      if (!isEditing) return;
      const el = editorRef.current;
      if (!el) return;
      el.focus();
      if (editingSelectAll) {
        el.select();
      } else {
        const len = el.value.length;
        el.setSelectionRange(len, len);
      }
    }, [isEditing, editingSelectAll]);

    useLayoutEffect(() => {
      if (!isEditing) return;
      const el = editorRef.current;
      if (!el) return;
      el.style.height = 'auto';
      el.style.height = `${el.scrollHeight}px`;
    }, [isEditing, node.title, ln.width]);

    const hasExplicitShape = Boolean(node.style?.shape);
    const shape = node.style?.shape ?? 'rounded';
    const isUnderline =
      ln.depth > 0 && (hasExplicitShape ? shape === 'underline' : doc.mapSkin === 'underline');
    const progress =
      node.children.length > 0 ? computeTaskProgress(doc, node.id) : { total: 0, completed: 0 };
    const descendantCount =
      node.folded && node.children.length > 0 ? computeDescendantCount(doc, node.id) : 0;

    const taskOptions = doc.taskOptions ?? {};
    const checkboxStyle = taskOptions.checkboxStyle ?? 'circle';
    const progressStyle = taskOptions.progressStyle ?? 'ring';
    const strikeCompleted = taskOptions.strikethroughCompleted ?? true;
    const dimCompleted = taskOptions.dimCompleted ?? true;
    const taskStatus = getTaskStatus(node.task);

    const badges: { id: string; badge: NodeBadge }[] = [];
    for (const dec of decorators) {
      try {
        const res = dec.renderBadge(node, doc);
        if (res) badges.push({ id: dec.id, badge: res });
      } catch {
        // isolate plugin errors
      }
    }

    const fontSize =
      node.style?.fontSize ?? (ln.depth === 0 ? 17 : ln.depth === 1 ? 14 : 13.5);
    const fontWeight =
      node.style?.fontWeight ??
      (ln.depth === 0 ? 'bold' : ln.depth === 1 ? 'semibold' : 'medium');

    const fontWeightNum =
      fontWeight === 'bold'
        ? 650
        : fontWeight === 'semibold'
          ? 600
          : fontWeight === 'medium'
            ? 500
            : 400;

    const textAlign = node.style?.textAlign ?? 'center';
    const outwardLeft = layoutMode !== 'vertical-down' && ln.side === 'left' && ln.depth > 0;
    const resizeSide: Side = outwardLeft ? 'left' : 'right';

    const customFontPreset = node.style?.fontPreset
      ? getFontPresetById(node.style.fontPreset)
      : null;
    const customFontFamily = customFontPreset
      ? ln.depth === 0
        ? customFontPreset.rootFont
        : customFontPreset.nodeFont
      : undefined;

    const customStyle: React.CSSProperties = {
      width: ln.width,
      minHeight: ln.height,
      fontSize,
      fontWeight: fontWeightNum,
      fontFamily: customFontFamily,
      backgroundColor: node.style?.fillColor || undefined,
      color: node.style?.textColor || undefined,
      borderColor: node.style?.borderColor || undefined,
      '--nx': `${ln.x}px`,
      '--ny': `${ln.y}px`,
      '--branch-color': ln.branchColor,
      '--bloom-dx': bloomOffset ? `${bloomOffset.dx.toFixed(1)}px` : undefined,
      '--bloom-dy': bloomOffset ? `${bloomOffset.dy.toFixed(1)}px` : undefined,
      zIndex: isDraggingSelf ? 40 : isEditing ? 14 : isSelected ? 10 : 5,
    } as React.CSSProperties;

    const classNames = [
      'mf-node',
      ln.depth === 0 ? 'is-root' : '',
      !hasExplicitShape ? 'uses-skin' : `shape-${shape}`,
      isSelected ? 'is-selected' : '',
      isSearchMatch ? 'is-search-match' : '',
      isDimmed ? 'is-dimmed' : '',
      isSpawning ? 'is-spawning' : '',
      isDraggingSelf ? 'is-dragging-self is-floating' : '',
      isUnfolding ? 'is-unfolding' : '',
      dropState === 'inside' ? 'is-drop-inside' : '',
      dropState === 'before' ? 'is-drop-before' : '',
      dropState === 'after' ? 'is-drop-after' : '',
    ]
      .filter(Boolean)
      .join(' ');

    const showInlineProgress = progress.total > 0 && progressStyle !== 'bar';
    const showInlineCheckbox = Boolean(node.task?.enabled) && !showInlineProgress;
    const isTaskGroupComplete = progress.total > 0 && progress.completed === progress.total;
    const isEffectivelyDone =
      Boolean(node.task?.enabled) &&
      (progress.total > 0 ? isTaskGroupComplete : taskStatus === 'done');
    const isEffectivelyCancelled =
      Boolean(node.task?.enabled) && progress.total === 0 && taskStatus === 'cancelled';

    const titleClasses = [
      'mf-node-title',
      isEffectivelyDone && strikeCompleted ? 'is-completed' : '',
      isEffectivelyDone && dimCompleted ? 'is-completed-dim' : '',
      isEffectivelyCancelled ? 'is-cancelled' : '',
    ]
      .filter(Boolean)
      .join(' ');

    const renderFoldBadge = () =>
      node.children.length > 0 ? (
        <button
          type="button"
          className={`mf-fold-badge ${node.folded ? 'is-folded' : ''}`}
          data-testid={`fold-badge-${node.id}`}
          title={node.folded ? `Unfold (${descendantCount} hidden)` : 'Fold branch'}
          onMouseDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            onToggleFold(node.id);
          }}
        >
          {node.folded ? (
            `+${descendantCount}`
          ) : outwardLeft ? (
            <ChevronRight size={11} />
          ) : (
            <ChevronLeft size={11} />
          )}
        </button>
      ) : null;

    const renderQuickAddDot = (side?: Side, testIdOverride?: string) =>
      !isEditing ? (
        <button
          type="button"
          className="mf-node-action-dot"
          data-testid={testIdOverride ?? `quick-add-${node.id}`}
          title="Click to add child (Tab) or drag to place branch"
          aria-label={`Add child to ${node.title}`}
          onMouseDown={(e) => {
            e.stopPropagation();
            if (onQuickAddPointerDown) {
              quickAddPointerRef.current = side ?? 'default';
              onQuickAddPointerDown(e, node.id, side);
            }
          }}
          onClick={(e) => {
            e.stopPropagation();
            if (onQuickAddPointerDown && quickAddPointerRef.current !== null) {
              quickAddPointerRef.current = null;
              return;
            }
            quickAddPointerRef.current = null;
            onQuickAddChild(node.id, side);
          }}
        >
          <Plus size={12} />
        </button>
      ) : null;

    const isBalancedRoot = ln.depth === 0 && layoutMode === 'horizontal-balanced';
    const mainJustify =
      textAlign === 'left'
        ? 'flex-start'
        : textAlign === 'right'
          ? 'flex-end'
          : 'center';

    return (
      <div
        className={classNames}
        style={customStyle}
        data-testid={`mind-node-${node.id}`}
        data-node-id={node.id}
        data-depth={ln.depth}
        data-selected={isSelected ? 'true' : 'false'}
        onMouseDown={(e) => onPointerDown(e, node.id)}
        onDoubleClick={(e) => onDoubleClick(e, node.id)}
        onContextMenu={(e) => onContextMenu(e, node.id)}
      >
        <div className="mf-node-main" style={{ justifyContent: mainJustify }}>
          {showInlineCheckbox && (
            <TaskCheckbox
              nodeId={node.id}
              title={node.title}
              status={progress.total > 0 ? (isTaskGroupComplete ? 'done' : 'todo') : taskStatus}
              styleType={checkboxStyle}
              color={ln.branchColor}
              testId={`task-checkbox-${node.id}`}
              onToggle={() =>
                progress.total > 0 && onToggleSubtreeTasks
                  ? onToggleSubtreeTasks(node.id)
                  : onToggleTaskCompleted(node.id)
              }
            />
          )}

          {showInlineProgress && (
            <TaskProgressIndicator
              nodeId={node.id}
              progress={progress}
              styleType={progressStyle}
              color={ln.branchColor}
              onToggle={onToggleSubtreeTasks ? () => onToggleSubtreeTasks(node.id) : undefined}
            />
          )}

          {node.sticker && (
            <span
              style={{
                fontSize: 13,
                lineHeight: 1,
                flexShrink: 0,
                color: ln.branchColor,
              }}
            >
              {node.sticker}
            </span>
          )}

          {isEditing ? (
            <textarea
              ref={editorRef}
              className="mf-node-editor"
              data-testid={`node-editor-${node.id}`}
              rows={Math.max(1, node.title.split('\n').length)}
              value={node.title}
              style={{ textAlign }}
              onMouseDown={(e) => e.stopPropagation()}
              onChange={(e) => onLiveChangeTitle(node.id, e.target.value)}
              onBlur={() => onFinishEdit()}
              onKeyDown={(e) => {
                e.stopPropagation();
                if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                  e.preventDefault();
                  if (onFinishAndAddSibling) {
                    onFinishAndAddSibling(node.id);
                  } else {
                    onFinishEdit();
                  }
                } else if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  onFinishEdit();
                } else if (e.key === 'Escape') {
                  e.preventDefault();
                  onCancelEdit();
                } else if (e.key === 'Tab') {
                  e.preventDefault();
                  onFinishAndAddChild(node.id);
                }
              }}
            />
          ) : (
            <div className={titleClasses} style={{ textAlign }}>
              {renderInlineMarkdown(node.title)}
            </div>
          )}

          {node.notes && node.notes.trim().length > 0 && (
            <button
              type="button"
              title="Open note"
              aria-label={`Open note for ${node.title}`}
              data-testid={`node-note-btn-${node.id}`}
              onMouseDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                onOpenNotePopover(node.id);
              }}
              style={{
                color: 'var(--text-muted)',
                display: 'inline-flex',
                alignItems: 'center',
                flexShrink: 0,
              }}
            >
              <FileText size={13} />
            </button>
          )}
        </div>

        {progress.total > 0 && progressStyle === 'bar' && (
          <TaskProgressIndicator
            nodeId={node.id}
            progress={progress}
            styleType="bar"
            color={ln.branchColor}
          />
        )}

        {node.image?.src && (
          <img
            src={node.image.src}
            alt={node.image.alt || node.title}
            draggable={false}
            style={{
              alignSelf: 'center',
              marginTop: 7,
              width: '100%',
              maxWidth: Math.min(240, node.image.width || 160),
              maxHeight: 160,
              objectFit: 'cover',
              border: '1px solid var(--line)',
              filter: 'grayscale(1) contrast(1.04)',
            }}
          />
        )}

        {(node.tagIds.length > 0 || badges.length > 0) && (
          <div className="mf-node-tags" style={{ justifyContent: mainJustify }}>
            {node.tagIds.map((tid) => {
              const tag = doc.tags[tid];
              if (!tag) return null;
              const isRedTag =
                tag.color.toLowerCase() === '#b22820' ||
                tag.color.toLowerCase() === '#d9483b' ||
                tag.color.toLowerCase() === '#ef4444';
              const tagStroke = isRedTag ? 'var(--editorial-red)' : 'var(--ink)';
              return (
                <span
                  key={tid}
                  className="mf-tag-pill"
                  style={{
                    color: tagStroke,
                    background: 'var(--paper)',
                    border: `1px solid ${tagStroke}`,
                  }}
                >
                  <span
                    style={{
                      width: 4,
                      height: 4,
                      background: tagStroke,
                    }}
                  />
                  {tag.name}
                </span>
              );
            })}
            {badges.map(({ id, badge }) => (
              <span
                key={id}
                title={badge.tooltip}
                data-testid={`decorator-badge-${node.id}-${id}`}
                className="mf-tag-pill"
                style={{
                  color: 'var(--ink)',
                  background: 'var(--paper)',
                  border: '1px solid var(--ink)',
                }}
              >
                {badge.text}
              </span>
            ))}
          </div>
        )}

        {/* Horizontal underline bar is drawn seamlessly inside SVG BranchLayer; fallback bar only for vertical-down */}
        {isUnderline && layoutMode === 'vertical-down' && (
          <span className="mf-node-underline" aria-hidden="true" />
        )}

        {/* MindNode-style live width resize knob */}
        {isSingleSelected && !isEditing && !isDraggingSelf && onResizeWidthPointerDown && (
          <button
            type="button"
            className={`mf-width-handle ${resizeSide === 'left' ? 'is-left' : 'is-right'}`}
            data-testid={`width-resize-handle-${node.id}`}
            title="Drag horizontally to resize width · Double-click for Auto"
            aria-label={`Resize width of ${node.title}`}
            onMouseDown={(e) => {
              e.stopPropagation();
              onResizeWidthPointerDown(e, node.id, resizeSide);
            }}
            onDoubleClick={(e) => {
              e.stopPropagation();
              onResetWidth?.(node.id);
            }}
            onClick={(e) => e.stopPropagation()}
          />
        )}

        {isBalancedRoot ? (
          <>
            {!isEditing && (
              <div className="mf-node-controls is-left">
                {renderQuickAddDot('left', `quick-add-left-${node.id}`)}
              </div>
            )}
            {(node.folded || !isEditing) && (
              <div
                className={`mf-node-controls is-right ${node.folded ? 'is-has-folded' : ''}`}
              >
                {node.folded && renderFoldBadge()}
                {renderQuickAddDot('right')}
              </div>
            )}
          </>
        ) : (
          (node.children.length > 0 || !isEditing) && (
            <div
              className={`mf-node-controls ${
                layoutMode === 'vertical-down'
                  ? 'is-bottom'
                  : outwardLeft
                    ? 'is-left'
                    : 'is-right'
              } ${isUnderline && layoutMode !== 'vertical-down' ? 'is-underline-controls' : ''} ${
                node.folded ? 'is-has-folded' : ''
              }`}
            >
              {outwardLeft ? (
                <>
                  {renderQuickAddDot()}
                  {renderFoldBadge()}
                </>
              ) : (
                <>
                  {renderFoldBadge()}
                  {renderQuickAddDot()}
                </>
              )}
            </div>
          )
        )}
      </div>
    );
  },
);
