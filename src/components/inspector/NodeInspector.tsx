import React, { useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Check,
  ImagePlus,
  Layers,
  Minus,
  MoveHorizontal,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { usePluginSnapshot } from '../../hooks/usePluginSnapshot';
import { getDesktopBridge, pickBrowserFile } from '../../io/platform';
import { MAX_CUSTOM_NODE_WIDTH, MIN_CUSTOM_NODE_WIDTH } from '../../layout/measure';
import { FONT_PRESETS, STICKER_PRESETS, SWATCH_PALETTE } from '../../model/defaults';
import { getTaskStatus } from '../../model/graph';
import {
  FontPreset,
  FontWeight,
  MindDocument,
  MindNode,
  NodeShape,
  NodeStyle,
  StrokeStyle,
  TaskStatus,
} from '../../model/types';
import { pluginRegistry } from '../../plugins/registry';
import { useMindStore } from '../../store/useMindStore';
import { getContrastInk } from '../../utils/colorContrast';

interface NodeInspectorProps {
  doc: MindDocument;
  nodes: MindNode[];
}

const FILL_SWATCHES = [
  '#1C1F26',
  '#172554',
  '#064E3B',
  '#451A03',
  '#4C0519',
  '#3B0764',
  '#F8FAFC',
  '#E4E4E7',
];

const FONT_SIZE_PRESETS = [
  { label: 'S', value: 12 },
  { label: 'M', value: 14 },
  { label: 'L', value: 16 },
  { label: 'XL', value: 20 },
];

const FONT_WEIGHT_OPTIONS: { id: FontWeight; label: string }[] = [
  { id: 'normal', label: 'Reg' },
  { id: 'medium', label: 'Med' },
  { id: 'semibold', label: 'Semi' },
  { id: 'bold', label: 'Bold' },
];

function getShared<T>(items: MindNode[], getter: (n: MindNode) => T): {
  value: T | undefined;
  mixed: boolean;
} {
  if (items.length === 0) return { value: undefined, mixed: false };
  const first = getter(items[0]);
  for (let i = 1; i < items.length; i += 1) {
    if (getter(items[i]) !== first) {
      return { value: undefined, mixed: true };
    }
  }
  return { value: first, mixed: false };
}

export const NodeInspector: React.FC<NodeInspectorProps> = ({ doc, nodes }) => {
  const [newTagName, setNewTagName] = useState('');
  const [newTagColor, setNewTagColor] = useState(SWATCH_PALETTE[0]);
  const [notePreview, setNotePreview] = useState(false);

  const pluginSnap = usePluginSnapshot();
  const updateNodeById = useMindStore((s) => s.updateNodeById);
  const updateNodesByIds = useMindStore((s) => s.updateNodesByIds);
  const applyNodeStyleToChildren = useMindStore((s) => s.applyNodeStyleToChildren);
  const toggleNodeTask = useMindStore((s) => s.toggleNodeTask);
  const toggleNodesTask = useMindStore((s) => s.toggleNodesTask);
  const cycleNodeTaskStatus = useMindStore((s) => s.cycleNodeTaskStatus);
  const setNodeTaskStatus = useMindStore((s) => s.setNodeTaskStatus);
  const createTag = useMindStore((s) => s.createTag);
  const toggleTagOnNode = useMindStore((s) => s.toggleTagOnNode);
  const setTagOnNodes = useMindStore((s) => s.setTagOnNodes);
  const selectedNodeIds = useMindStore((s) => s.selectedNodeIds);

  const node = nodes[0];
  if (!node) return null;

  const isMulti = nodes.length > 1;
  const targetIds = nodes.map((n) => n.id);

  const applyStyle = (stylePatch: Partial<NodeStyle>) => {
    if (isMulti) {
      updateNodesByIds(targetIds, { style: stylePatch });
    } else {
      updateNodeById(node.id, { style: stylePatch });
    }
  };

  const applyPatch = (patch: Partial<MindNode>) => {
    if (isMulti) {
      updateNodesByIds(targetIds, patch);
    } else {
      updateNodeById(node.id, patch);
    }
  };

  const handleResetStyles = () => {
    updateNodesByIds(targetIds, { style: undefined }, { replaceStyle: true });
  };

  const handleAttachImage = async () => {
    const bridge = getDesktopBridge();
    if (bridge) {
      const res = await bridge.openImageDialog();
      if (res) {
        updateNodeById(node.id, { image: { src: res.dataUrl, width: 180, alt: res.name } });
      }
      return;
    }
    const file = await pickBrowserFile('image/*');
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        updateNodeById(node.id, {
          image: { src: reader.result, width: 180, alt: file.name },
        });
      }
    };
    reader.readAsDataURL(file);
  };

  const shapes: { id: NodeShape; label: string }[] = [
    { id: 'rounded', label: 'Rounded' },
    { id: 'pill', label: 'Pill' },
    { id: 'underline', label: 'Line' },
    { id: 'rectangle', label: 'Box' },
    { id: 'diamond', label: 'Gem' },
  ];

  const strokes: StrokeStyle[] = ['solid', 'dashed', 'dotted'];
  const tags = Object.values(doc.tags);
  const matchingActions = pluginSnap.nodeActions.filter(
    (a) => !a.when || a.when(node, doc),
  );

  // Shared / mixed state helpers across selection
  const widthState = getShared(nodes, (n) => n.style?.width);
  const alignState = getShared(nodes, (n) => n.style?.textAlign ?? 'center');
  const shapeState = getShared(nodes, (n) => n.style?.shape);
  const branchColorState = getShared(nodes, (n) => n.style?.branchColor);
  const fillColorState = getShared(nodes, (n) => n.style?.fillColor);
  const strokeState = getShared(nodes, (n) => n.style?.branchStroke ?? 'solid');
  const fontPresetState = getShared(nodes, (n) => n.style?.fontPreset ?? '');
  const fontSizeState = getShared(nodes, (n) => n.style?.fontSize);
  const fontWeightState = getShared(nodes, (n) => n.style?.fontWeight);
  const stickerState = getShared(nodes, (n) => n.sticker);

  const allHaveTask = nodes.every((n) => Boolean(n.task?.enabled));
  const someHaveTask = nodes.some((n) => Boolean(n.task?.enabled));
  const hasAnyCustomStyle = nodes.some(
    (n) => n.style && Object.values(n.style).some((v) => v !== undefined),
  );

  return (
    <div>
      {/* Title & Task (or Multi-Selection Summary) */}
      <div className="mf-insp-section">
        {isMulti ? (
          <div
            data-testid="multi-selection-banner"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
              padding: '8px 10px',
              borderRadius: 'var(--radius-sm)',
              background: 'color-mix(in srgb, var(--accent) 12%, var(--canvas-bg))',
              border: '1px solid color-mix(in srgb, var(--accent) 36%, transparent)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 7, minWidth: 0 }}>
              <Layers size={14} style={{ color: 'var(--accent)', flexShrink: 0 }} />
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-primary)' }}>
                  {nodes.length} nodes selected
                </div>
                <div style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
                  Edits apply to all selected
                </div>
              </div>
            </div>
            {hasAnyCustomStyle && (
              <button
                type="button"
                className="mf-btn"
                title="Clear custom styles on selected nodes"
                data-testid="inspector-reset-styles"
                onClick={handleResetStyles}
                style={{ height: 24, padding: '0 7px', fontSize: 10.5, flexShrink: 0 }}
              >
                <RotateCcw size={11} />
                <span>Reset</span>
              </button>
            )}
          </div>
        ) : (
          <>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
              <span className="mf-insp-label">Node</span>
              {hasAnyCustomStyle && (
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                  {node.children.length > 0 && (
                    <button
                      type="button"
                      title="Apply this node's style to all existing children"
                      data-testid="inspector-apply-style-to-children"
                      onClick={() => applyNodeStyleToChildren(node.id)}
                      style={{
                        fontSize: 10.5,
                        color: 'var(--accent)',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 3,
                      }}
                    >
                      Apply to children
                    </button>
                  )}
                  <button
                    type="button"
                    title="Reset custom node styles"
                    data-testid="inspector-reset-styles"
                    onClick={handleResetStyles}
                    style={{
                      fontSize: 10.5,
                      color: 'var(--text-muted)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 3,
                    }}
                  >
                    <RotateCcw size={10} /> Reset
                  </button>
                </div>
              )}
            </div>
            <input
              className="mf-input"
              value={node.title}
              data-testid="inspector-node-title"
              onChange={(e) => updateNodeById(node.id, { title: e.target.value })}
            />
          </>
        )}

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 4 }}>
          <button
            type="button"
            className={`mf-btn ${allHaveTask ? 'is-primary' : ''}`}
            data-testid="inspector-toggle-task"
            onClick={() =>
              isMulti ? toggleNodesTask(targetIds, !allHaveTask) : toggleNodeTask(node.id)
            }
            style={{ flex: 1 }}
          >
            <Check size={13} />
            <span>
              {isMulti
                ? allHaveTask
                  ? `Tasks Enabled (${nodes.length})`
                  : someHaveTask
                    ? `Enable Tasks on All (${nodes.length})`
                    : `Add Tasks (${nodes.length})`
                : node.task?.enabled
                  ? 'Task Enabled'
                  : 'Add Task Checkbox'}
            </span>
          </button>
          {!isMulti && node.task?.enabled && (() => {
            const st = getTaskStatus(node.task);
            const labelMap: Record<TaskStatus, string> = {
              todo: 'Todo',
              'in-progress': 'In Progress',
              done: 'Completed',
              cancelled: 'Cancelled',
            };
            return (
              <button
                type="button"
                className="mf-btn"
                data-testid="inspector-cycle-task"
                onClick={() => cycleNodeTaskStatus(node.id)}
              >
                {doc.taskOptions?.taskMode === 'workflow'
                  ? labelMap[st]
                  : st === 'done'
                    ? 'Completed'
                    : 'Mark Done'}
              </button>
            );
          })()}
        </div>

        {!isMulti && node.task?.enabled && doc.taskOptions?.taskMode === 'workflow' && (
          <div className="mf-segmented" style={{ marginTop: 6 }}>
            {(
              [
                { id: 'todo', label: 'Todo' },
                { id: 'in-progress', label: 'Doing' },
                { id: 'done', label: 'Done' },
                { id: 'cancelled', label: 'Cancel' },
              ] as { id: TaskStatus; label: string }[]
            ).map((opt) => {
              const active = getTaskStatus(node.task) === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  data-testid={`inspector-task-status-${opt.id}`}
                  className={`mf-segmented-btn ${active ? 'is-active' : ''}`}
                  onClick={() => setNodeTaskStatus(node.id, opt.id)}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Typography (Per-Node / Multi-Selection) */}
      <div className="mf-insp-section">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span className="mf-insp-label">Typography</span>
          <span style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
            {fontSizeState.mixed
              ? 'Mixed'
              : fontSizeState.value
                ? `${fontSizeState.value}px`
                : 'Auto'}
          </span>
        </div>

        <select
          className="mf-input"
          aria-label="Node font family"
          data-testid="inspector-node-font"
          value={fontPresetState.mixed ? '__mixed__' : fontPresetState.value ?? ''}
          onChange={(e) => {
            const val = e.target.value;
            if (val === '__mixed__') return;
            applyStyle({ fontPreset: val ? (val as FontPreset) : undefined });
          }}
          style={{ height: 29, padding: '0 8px', fontSize: 12 }}
        >
          {fontPresetState.mixed && <option value="__mixed__">Mixed fonts…</option>}
          <option value="">Map Default Font</option>
          {FONT_PRESETS.map((fp) => (
            <option key={fp.id} value={fp.id}>
              {fp.name}
            </option>
          ))}
        </select>

        <div style={{ display: 'flex', alignItems: 'center', gap: 5, marginTop: 4 }}>
          <div className="mf-segmented" style={{ flex: 1 }}>
            <button
              type="button"
              data-testid="inspector-font-size-auto"
              className={`mf-segmented-btn ${!fontSizeState.mixed && !fontSizeState.value ? 'is-active' : ''}`}
              onClick={() => applyStyle({ fontSize: undefined })}
            >
              Auto
            </button>
            {FONT_SIZE_PRESETS.map((sz) => (
              <button
                key={sz.value}
                type="button"
                data-testid={`inspector-font-size-${sz.value}`}
                className={`mf-segmented-btn ${!fontSizeState.mixed && fontSizeState.value === sz.value ? 'is-active' : ''}`}
                onClick={() => applyStyle({ fontSize: sz.value })}
              >
                {sz.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mf-segmented" style={{ marginTop: 4 }}>
          {FONT_WEIGHT_OPTIONS.map((w) => (
            <button
              key={w.id}
              type="button"
              data-testid={`inspector-font-weight-${w.id}`}
              className={`mf-segmented-btn ${!fontWeightState.mixed && fontWeightState.value === w.id ? 'is-active' : ''}`}
              onClick={() => applyStyle({ fontWeight: w.id })}
            >
              {w.label}
            </button>
          ))}
        </div>
      </div>

      {/* Width, Alignment, Shape & Branch Colors */}
      <div className="mf-insp-section">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
          <span className="mf-insp-label">Width</span>
          <span style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
            {widthState.mixed
              ? 'Mixed'
              : widthState.value
                ? `${widthState.value}px`
                : 'Auto'}
          </span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
          <button
            type="button"
            className="mf-btn"
            title="Auto-fit width to text"
            aria-label="Auto-fit width"
            data-testid="inspector-node-width-auto"
            onClick={() => applyStyle({ width: undefined })}
            style={{
              width: 29,
              padding: 0,
              flexShrink: 0,
              color: !widthState.mixed && !widthState.value ? 'var(--accent)' : 'var(--text-secondary)',
              borderColor: !widthState.mixed && !widthState.value ? 'var(--accent)' : undefined,
            }}
          >
            <MoveHorizontal size={13} />
          </button>
          <button
            type="button"
            className="mf-btn"
            title="Decrease width by 20px"
            aria-label="Decrease width"
            data-testid="inspector-node-width-dec"
            onClick={() => {
              const base = widthState.value ?? 180;
              const next = Math.max(MIN_CUSTOM_NODE_WIDTH, base - 20);
              applyStyle({ width: next });
            }}
            style={{ width: 26, padding: 0, flexShrink: 0 }}
          >
            <Minus size={12} />
          </button>
          <input
            type="number"
            min={MIN_CUSTOM_NODE_WIDTH}
            max={MAX_CUSTOM_NODE_WIDTH}
            step={10}
            className="mf-input"
            aria-label="Node width"
            data-testid="inspector-node-width"
            placeholder={widthState.mixed ? 'Mixed' : 'Auto'}
            value={widthState.mixed ? '' : widthState.value ?? ''}
            onChange={(e) => {
              const raw = e.target.value.trim();
              if (!raw) {
                applyStyle({ width: undefined });
                return;
              }
              const parsed = Number(raw);
              if (Number.isFinite(parsed)) {
                applyStyle({
                  width: Math.max(
                    MIN_CUSTOM_NODE_WIDTH,
                    Math.min(MAX_CUSTOM_NODE_WIDTH, Math.round(parsed)),
                  ),
                });
              }
            }}
            style={{ textAlign: 'center', padding: '0 6px', height: 29 }}
          />
          <button
            type="button"
            className="mf-btn"
            title="Increase width by 20px"
            aria-label="Increase width"
            data-testid="inspector-node-width-inc"
            onClick={() => {
              const base = widthState.value ?? 180;
              const next = Math.min(MAX_CUSTOM_NODE_WIDTH, base + 20);
              applyStyle({ width: next });
            }}
            style={{ width: 26, padding: 0, flexShrink: 0 }}
          >
            <Plus size={12} />
          </button>
        </div>

        <span className="mf-insp-label" style={{ marginTop: 6 }}>
          Text Align
        </span>
        <div className="mf-segmented">
          {(
            [
              { id: 'left', label: 'Left', icon: <AlignLeft size={12.5} /> },
              { id: 'center', label: 'Center', icon: <AlignCenter size={12.5} /> },
              { id: 'right', label: 'Right', icon: <AlignRight size={12.5} /> },
            ] as const
          ).map((al) => {
            const active = !alignState.mixed && alignState.value === al.id;
            return (
              <button
                key={al.id}
                type="button"
                title={`Align ${al.label}`}
                aria-label={`Align ${al.label}`}
                data-testid={`inspector-align-${al.id}`}
                className={`mf-segmented-btn ${active ? 'is-active' : ''}`}
                onClick={() => applyStyle({ textAlign: al.id })}
              >
                {al.icon}
              </button>
            );
          })}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 6 }}>
          <span className="mf-insp-label">Shape</span>
          {!shapeState.mixed && shapeState.value && (
            <button
              type="button"
              data-testid="inspector-shape-auto"
              style={{ fontSize: 10.5, color: 'var(--text-muted)' }}
              onClick={() => applyStyle({ shape: undefined })}
            >
              Skin Default
            </button>
          )}
        </div>
        <div className="mf-segmented">
          {shapes.map((sh) => {
            const resolved = shapeState.value ?? (isMulti ? undefined : 'rounded');
            const active = !shapeState.mixed && resolved === sh.id;
            return (
              <button
                key={sh.id}
                type="button"
                data-testid={`inspector-shape-${sh.id}`}
                className={`mf-segmented-btn ${active ? 'is-active' : ''}`}
                onClick={() => applyStyle({ shape: sh.id })}
              >
                {sh.label}
              </button>
            );
          })}
        </div>

        <span className="mf-insp-label" style={{ marginTop: 6 }}>
          Branch & Accent Color
        </span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          {SWATCH_PALETTE.map((c) => {
            const active =
              !branchColorState.mixed &&
              branchColorState.value?.toLowerCase() === c.toLowerCase();
            return (
              <button
                key={c}
                type="button"
                title={`Set color ${c}`}
                data-testid={`inspector-branch-color-${c.slice(1).toLowerCase()}`}
                onClick={() => applyStyle({ branchColor: c })}
                style={{
                  width: 20,
                  height: 20,
                  borderRadius: '50%',
                  background: c,
                  border: active
                    ? '2px solid var(--text-primary)'
                    : '1px solid rgba(255,255,255,0.18)',
                }}
              />
            );
          })}
          <button
            type="button"
            className="mf-btn"
            data-testid="inspector-branch-color-auto"
            style={{ height: 22, padding: '0 7px', fontSize: 11 }}
            onClick={() => applyStyle({ branchColor: undefined })}
          >
            Auto
          </button>
        </div>

        <span className="mf-insp-label" style={{ marginTop: 6 }}>
          Node Fill
        </span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          {FILL_SWATCHES.map((c) => {
            const active =
              !fillColorState.mixed &&
              fillColorState.value?.toLowerCase() === c.toLowerCase();
            return (
              <button
                key={c}
                type="button"
                title={`Set fill ${c}`}
                data-testid={`inspector-fill-color-${c.slice(1).toLowerCase()}`}
                onClick={() =>
                  applyStyle({
                    fillColor: c,
                    textColor: getContrastInk(c) === '#09090B' ? '#09090B' : '#F8FAFC',
                  })
                }
                style={{
                  width: 20,
                  height: 20,
                  borderRadius: 5,
                  background: c,
                  border: active
                    ? '2px solid var(--accent)'
                    : '1px solid rgba(255,255,255,0.18)',
                }}
              />
            );
          })}
          <button
            type="button"
            className="mf-btn"
            data-testid="inspector-fill-color-auto"
            style={{ height: 22, padding: '0 7px', fontSize: 11 }}
            onClick={() => applyStyle({ fillColor: undefined, textColor: undefined })}
          >
            Auto
          </button>
        </div>

        <span className="mf-insp-label" style={{ marginTop: 6 }}>
          Branch Line
        </span>
        <div className="mf-segmented">
          {strokes.map((st) => (
            <button
              key={st}
              type="button"
              data-testid={`inspector-stroke-${st}`}
              className={`mf-segmented-btn ${!strokeState.mixed && strokeState.value === st ? 'is-active' : ''}`}
              onClick={() => applyStyle({ branchStroke: st })}
            >
              {st[0].toUpperCase() + st.slice(1)}
            </button>
          ))}
        </div>
      </div>

      {/* Visual Tags */}
      <div className="mf-insp-section">
        <span className="mf-insp-label">Visual Tags</span>
        {tags.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
            {tags.map((tag) => {
              const allAssigned = nodes.every((n) => n.tagIds.includes(tag.id));
              const someAssigned = nodes.some((n) => n.tagIds.includes(tag.id));
              return (
                <button
                  key={tag.id}
                  type="button"
                  data-testid={`inspector-tag-${tag.name}`}
                  onClick={() =>
                    isMulti
                      ? setTagOnNodes(targetIds, tag.id, !allAssigned)
                      : toggleTagOnNode(node.id, tag.id)
                  }
                  className="mf-tag-pill"
                  style={{
                    height: 22,
                    padding: '0 8px',
                    fontSize: 11.5,
                    color: tag.color,
                    background: allAssigned
                      ? `${tag.color}30`
                      : someAssigned
                        ? `${tag.color}20`
                        : `${tag.color}12`,
                    border: `1px solid ${allAssigned || someAssigned ? tag.color : `${tag.color}36`}`,
                  }}
                >
                  {allAssigned ? '✓ ' : someAssigned ? '– ' : ''}
                  {tag.name}
                </button>
              );
            })}
          </div>
        )}

        <div style={{ display: 'flex', gap: 6, marginTop: 4 }}>
          <input
            className="mf-input"
            data-testid="new-tag-name-input"
            placeholder="New tag name..."
            value={newTagName}
            onChange={(e) => setNewTagName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && newTagName.trim()) {
                const tid = createTag(newTagName, newTagColor);
                if (tid) {
                  if (isMulti) {
                    setTagOnNodes(targetIds, tid, true);
                  } else {
                    toggleTagOnNode(node.id, tid);
                  }
                }
                setNewTagName('');
              }
            }}
          />
          <input
            type="color"
            aria-label="New tag color"
            value={newTagColor}
            onChange={(e) => setNewTagColor(e.target.value)}
            style={{
              width: 30,
              height: 30,
              padding: 2,
              background: 'var(--canvas-bg)',
              border: '1px solid var(--border-subtle)',
              borderRadius: 'var(--radius-sm)',
              cursor: 'pointer',
            }}
          />
          <button
            type="button"
            className="mf-btn"
            data-testid="create-tag-btn"
            onClick={() => {
              if (!newTagName.trim()) return;
              const tid = createTag(newTagName, newTagColor);
              if (tid) {
                if (isMulti) {
                  setTagOnNodes(targetIds, tid, true);
                } else {
                  toggleTagOnNode(node.id, tid);
                }
              }
              setNewTagName('');
            }}
          >
            <Plus size={13} />
          </button>
        </div>
      </div>

      {/* Markdown Notes (single selection) */}
      {!isMulti && (
        <div className="mf-insp-section">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span className="mf-insp-label">Markdown Notes</span>
            <button
              type="button"
              style={{ fontSize: 11, color: 'var(--accent)' }}
              onClick={() => setNotePreview((v) => !v)}
            >
              {notePreview ? 'Edit' : 'Preview'}
            </button>
          </div>
          {notePreview ? (
            <div
              style={{
                minHeight: 80,
                padding: '8px 9px',
                borderRadius: 'var(--radius-sm)',
                background: 'var(--canvas-bg)',
                border: '1px solid var(--border-subtle)',
                fontSize: 12,
                whiteSpace: 'pre-wrap',
              }}
            >
              {node.notes?.trim() || 'No notes yet.'}
            </div>
          ) : (
            <textarea
              className="mf-textarea"
              data-testid="inspector-notes-textarea"
              placeholder="Write rich Markdown notes for this node..."
              value={node.notes ?? ''}
              onChange={(e) =>
                updateNodeById(node.id, { notes: e.target.value || undefined })
              }
            />
          )}
        </div>
      )}

      {/* Stickers & Images */}
      <div className="mf-insp-section">
        <span className="mf-insp-label">{isMulti ? 'Sticker' : 'Sticker & Image'}</span>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
          {STICKER_PRESETS.map((st) => {
            const active = !stickerState.mixed && stickerState.value === st;
            return (
              <button
                key={st}
                type="button"
                onClick={() =>
                  applyPatch({
                    sticker: active ? undefined : st,
                  })
                }
                style={{
                  width: 26,
                  height: 26,
                  borderRadius: 5,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  background: active
                    ? 'color-mix(in srgb, var(--accent) 22%, transparent)'
                    : 'var(--canvas-bg)',
                  border: `1px solid ${active ? 'var(--accent)' : 'var(--border-subtle)'}`,
                }}
              >
                {st}
              </button>
            );
          })}
        </div>

        {!isMulti && (
          <>
            <div style={{ display: 'flex', gap: 6, marginTop: 6 }}>
              <button type="button" className="mf-btn" onClick={handleAttachImage} style={{ flex: 1 }}>
                <ImagePlus size={13.5} />
                <span>{node.image ? 'Replace Image' : 'Attach Image'}</span>
              </button>
              {node.image && (
                <button
                  type="button"
                  className="mf-btn is-danger"
                  aria-label="Remove image"
                  onClick={() => updateNodeById(node.id, { image: undefined })}
                >
                  <Trash2 size={13} />
                </button>
              )}
            </div>
            {node.image && (
              <input
                type="range"
                min={80}
                max={240}
                value={node.image.width}
                onChange={(e) =>
                  updateNodeById(node.id, {
                    image: { ...node.image!, width: Number(e.target.value) },
                  })
                }
              />
            )}
          </>
        )}
      </div>

      {/* Plugin Node Actions */}
      {matchingActions.length > 0 && (
        <div className="mf-insp-section">
          <span className="mf-insp-label">Plugin Actions</span>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
            {matchingActions.map((act) => (
              <button
                key={`${act.pluginId}:${act.id}`}
                type="button"
                className="mf-btn"
                style={{ justifyContent: 'flex-start' }}
                onClick={() => {
                  const ids = selectedNodeIds.length > 0 ? selectedNodeIds : [node.id];
                  void act.run(ids, pluginRegistry.getContext());
                }}
              >
                {act.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
