import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, FileText, Search } from 'lucide-react';
import { computeTaskProgress, getBranchColor, getTaskStatus } from '../../model/graph';
import { getThemeById } from '../../model/defaults';
import { useMindStore } from '../../store/useMindStore';
import { usePluginSnapshot } from '../../hooks/usePluginSnapshot';
import { TaskCheckbox } from '../canvas/TaskCheckbox';
import { TaskProgressIndicator } from '../canvas/TaskProgressIndicator';

type OutlineTab = 'all' | 'tasks' | 'notes';

export const OutlineSidebar: React.FC = () => {
  const [tab, setTab] = useState<OutlineTab>('all');
  const [filterText, setFilterText] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState('');
  const [draggedId, setDraggedId] = useState<string | null>(null);

  const pluginSnap = usePluginSnapshot();
  const doc = useMindStore((s) => s.document);
  const selectedNodeIds = useMindStore((s) => s.selectedNodeIds);
  const activeTagFilterIds = useMindStore((s) => s.activeTagFilterIds);

  const selectNodes = useMindStore((s) => s.selectNodes);
  const toggleNodeFold = useMindStore((s) => s.toggleNodeFold);
  const cycleNodeTaskStatus = useMindStore((s) => s.cycleNodeTaskStatus);
  const toggleSubtreeTasksById = useMindStore((s) => s.toggleSubtreeTasksById);
  const updateNodeById = useMindStore((s) => s.updateNodeById);
  const reparent = useMindStore((s) => s.reparent);
  const toggleTagFilter = useMindStore((s) => s.toggleTagFilter);

  const theme = useMemo(
    () => getThemeById(doc.themeId, pluginSnap.themes),
    [doc.themeId, pluginSnap.themes],
  );
  const selectedSet = useMemo(() => new Set(selectedNodeIds), [selectedNodeIds]);

  const matchingSubtreeSet = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    const needsFilter = tab !== 'all' || q.length > 0 || activeTagFilterIds.length > 0;
    if (!needsFilter) return null;

    const keep = new Set<string>();
    const tagSet = new Set(activeTagFilterIds);

    const checkMatches = (nodeId: string): boolean => {
      const node = doc.nodes[nodeId];
      if (!node) return false;

      let selfMatches = true;
      if (tab === 'tasks' && !node.task?.enabled) selfMatches = false;
      if (tab === 'notes' && (!node.notes || !node.notes.trim())) selfMatches = false;
      if (q && !node.title.toLowerCase().includes(q) && !(node.notes?.toLowerCase().includes(q))) {
        selfMatches = false;
      }
      if (tagSet.size > 0 && !node.tagIds.some((tid) => tagSet.has(tid))) {
        selfMatches = false;
      }

      let childMatches = false;
      for (const cid of node.children) {
        if (checkMatches(cid)) childMatches = true;
      }

      if (selfMatches || childMatches) {
        keep.add(nodeId);
        return true;
      }
      return false;
    };

    for (const rid of doc.roots) checkMatches(rid);
    return keep;
  }, [doc, tab, filterText, activeTagFilterIds]);

  const checkboxStyle = doc.taskOptions?.checkboxStyle ?? 'circle';
  const progressStyle = doc.taskOptions?.progressStyle ?? 'ring';
  const strikeCompleted = doc.taskOptions?.strikethroughCompleted ?? true;
  const dimCompleted = doc.taskOptions?.dimCompleted ?? true;

  const renderTree = (nodeId: string, depth: number): React.ReactNode => {
    const node = doc.nodes[nodeId];
    if (!node) return null;
    if (matchingSubtreeSet && !matchingSubtreeSet.has(nodeId)) return null;

    const isSelected = selectedSet.has(nodeId);
    const hasChildren = node.children.length > 0;
    const branchColor = getBranchColor(doc, nodeId, theme);
    const isEditing = editingId === nodeId;
    const taskStatus = getTaskStatus(node.task);
    const progress = hasChildren ? computeTaskProgress(doc, nodeId) : { total: 0, completed: 0 };
    const showInlineProgress = progress.total > 0 && progressStyle !== 'bar';
    const showInlineCheckbox = Boolean(node.task?.enabled) && !showInlineProgress;
    const isTaskGroupComplete = progress.total > 0 && progress.completed === progress.total;
    const isEffectivelyDone =
      Boolean(node.task?.enabled) &&
      (progress.total > 0 ? isTaskGroupComplete : taskStatus === 'done');
    const isEffectivelyCancelled =
      Boolean(node.task?.enabled) && progress.total === 0 && taskStatus === 'cancelled';

    return (
      <div key={nodeId}>
        <div
          className={`mf-outline-row ${isSelected ? 'is-selected' : ''}`}
          data-testid={`outline-item-${nodeId}`}
          style={{ paddingLeft: 6 + depth * 14 }}
          draggable={!isEditing && node.parentId !== null}
          onDragStart={() => setDraggedId(nodeId)}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            if (draggedId && draggedId !== nodeId) {
              reparent(draggedId, nodeId);
            }
            setDraggedId(null);
          }}
          onClick={() => {
            selectNodes([nodeId]);
            window.dispatchEvent(
              new CustomEvent('mindflow:pan-to-node', { detail: { nodeId } }),
            );
          }}
          onDoubleClick={() => {
            setDraftTitle(node.title);
            setEditingId(nodeId);
          }}
        >
          {hasChildren ? (
            <button
              type="button"
              className="mf-outline-chevron"
              aria-label={node.folded ? 'Expand' : 'Collapse'}
              onClick={(e) => {
                e.stopPropagation();
                toggleNodeFold(nodeId);
              }}
            >
              {node.folded ? <ChevronRight size={12} /> : <ChevronDown size={12} />}
            </button>
          ) : (
            <span
              style={{
                width: 16,
                height: 16,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <span
                style={{
                  width: 5,
                  height: 5,
                  borderRadius: '50%',
                  background: branchColor,
                  opacity: 0.75,
                }}
              />
            </span>
          )}

          {showInlineProgress ? (
            <TaskProgressIndicator
              nodeId={nodeId}
              progress={progress}
              styleType={progressStyle}
              color={branchColor}
              size={13}
              testId={null}
              onToggle={() => toggleSubtreeTasksById(nodeId)}
            />
          ) : showInlineCheckbox ? (
            <TaskCheckbox
              nodeId={nodeId}
              title={node.title}
              status={progress.total > 0 ? (isTaskGroupComplete ? 'done' : 'todo') : taskStatus}
              styleType={checkboxStyle}
              color={branchColor}
              size={13}
              onToggle={() =>
                progress.total > 0
                  ? toggleSubtreeTasksById(nodeId)
                  : cycleNodeTaskStatus(nodeId)
              }
            />
          ) : null}

          {isEditing ? (
            <input
              autoFocus
              value={draftTitle}
              onClick={(e) => e.stopPropagation()}
              onChange={(e) => setDraftTitle(e.target.value)}
              onBlur={() => {
                if (draftTitle.trim()) updateNodeById(nodeId, { title: draftTitle.trim() });
                setEditingId(null);
              }}
              onKeyDown={(e) => {
                e.stopPropagation();
                if (e.key === 'Enter') {
                  if (draftTitle.trim()) updateNodeById(nodeId, { title: draftTitle.trim() });
                  setEditingId(null);
                } else if (e.key === 'Escape') {
                  setEditingId(null);
                }
              }}
              style={{
                flex: 1,
                minWidth: 0,
                background: 'var(--canvas-bg)',
                border: '1px solid var(--accent)',
                borderRadius: 4,
                padding: '1px 5px',
                fontSize: 12.5,
                outline: 'none',
              }}
            />
          ) : (
            <span
              style={{
                flex: 1,
                minWidth: 0,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
                fontSize: 12.5,
                fontWeight: depth === 0 ? 600 : 450,
                textDecoration:
                  (isEffectivelyDone && strikeCompleted) || isEffectivelyCancelled
                    ? 'line-through'
                    : undefined,
                opacity:
                  (isEffectivelyDone && dimCompleted) || isEffectivelyCancelled
                    ? 0.56
                    : 1,
              }}
            >
              {node.title}
            </span>
          )}

          {node.notes && node.notes.trim() && (
            <FileText size={11.5} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
          )}
        </div>

        {!node.folded &&
          node.children.map((cid) => renderTree(cid, depth + 1))}
      </div>
    );
  };

  const tags = Object.values(doc.tags);

  return (
    <aside className="mf-sidebar" data-testid="outline-sidebar">
      <div className="mf-panel-header">
        <span>Outline</span>
        <span style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 500 }}>
          {Object.keys(doc.nodes).length}
        </span>
      </div>

      <div style={{ padding: '10px 10px 6px', display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div className="mf-segmented">
          {(['all', 'tasks', 'notes'] as OutlineTab[]).map((t) => (
            <button
              key={t}
              type="button"
              className={`mf-segmented-btn ${tab === t ? 'is-active' : ''}`}
              data-testid={`outline-tab-${t}`}
              onClick={() => setTab(t)}
            >
              {t === 'all' ? 'All' : t === 'tasks' ? 'Tasks' : 'Notes'}
            </button>
          ))}
        </div>

        <div style={{ position: 'relative' }}>
          <Search
            size={12.5}
            style={{
              position: 'absolute',
              left: 9,
              top: '50%',
              transform: 'translateY(-50%)',
              color: 'var(--text-muted)',
              pointerEvents: 'none',
            }}
          />
          <input
            className="mf-input"
            data-testid="outline-filter-input"
            placeholder="Filter outline..."
            value={filterText}
            onChange={(e) => setFilterText(e.target.value)}
            style={{ paddingLeft: 28, height: 28, fontSize: 12 }}
          />
        </div>

        {tags.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
            {tags.map((tag) => {
              const active = activeTagFilterIds.includes(tag.id);
              return (
                <button
                  key={tag.id}
                  type="button"
                  onClick={() => toggleTagFilter(tag.id)}
                  className="mf-tag-pill"
                  style={{
                    color: tag.color,
                    background: active ? `${tag.color}33` : `${tag.color}16`,
                    border: `1px solid ${active ? tag.color : `${tag.color}38`}`,
                  }}
                >
                  {tag.name}
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div className="mf-panel-scroll" style={{ padding: '4px 6px 14px' }}>
        {doc.roots.map((rid) => renderTree(rid, 0))}
      </div>
    </aside>
  );
};
