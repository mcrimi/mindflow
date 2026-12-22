import { getStrokeRenderData, getStrokesBounds } from '../drawing/inkEngine';
import { computeLayout } from '../layout/engine';
import { computeBranchPath, computeConnectionPath } from '../layout/geometry';
import { measureNode } from '../layout/measure';
import { getFontPresetById, resolveInkToneColor } from '../model/defaults';
import { computeTaskProgress } from '../model/graph';
import { MindDocument, ThemeDefinition } from '../model/types';
import { getContrastInk } from '../utils/colorContrast';

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function exportToSvg(doc: MindDocument, theme: ThemeDefinition): string {
  const layout = computeLayout(doc, theme);
  const fontPreset = getFontPresetById(doc.fontPreset);
  const strokes = doc.strokes ?? [];
  const strokesBounds = getStrokesBounds(strokes);

  const rawMinX = strokesBounds
    ? Math.min(layout.bounds.minX, strokesBounds.minX)
    : layout.bounds.minX;
  const rawMinY = strokesBounds
    ? Math.min(layout.bounds.minY, strokesBounds.minY)
    : layout.bounds.minY;
  const rawMaxX = strokesBounds
    ? Math.max(layout.bounds.maxX, strokesBounds.maxX)
    : layout.bounds.maxX;
  const rawMaxY = strokesBounds
    ? Math.max(layout.bounds.maxY, strokesBounds.maxY)
    : layout.bounds.maxY;

  const pad = 64;
  const minX = Math.floor(rawMinX - pad);
  const minY = Math.floor(rawMinY - pad);
  const width = Math.ceil(rawMaxX - rawMinX + pad * 2);
  const height = Math.ceil(rawMaxY - rawMinY + pad * 2);

  const branchParts: string[] = [];
  for (const branch of layout.branches) {
    const shape = computeBranchPath(branch, doc.branchStyle);
    const dash =
      branch.strokeStyle === 'dashed'
        ? ' stroke-dasharray="6 5"'
        : branch.strokeStyle === 'dotted'
          ? ' stroke-dasharray="2 4"'
          : '';
    if (shape.kind === 'fill') {
      branchParts.push(`<path d="${shape.d}" fill="${branch.color}" opacity="0.94" />`);
    } else {
      branchParts.push(
        `<path d="${shape.d}" fill="none" stroke="${branch.color}" stroke-width="${shape.strokeWidth.toFixed(1)}" stroke-linecap="round" stroke-linejoin="round"${dash} />`,
      );
    }
  }

  const connParts: string[] = [];
  const markerId = 'mf-arrow';
  for (const conn of Object.values(doc.connections)) {
    const fromBox = layout.nodes[conn.fromId];
    const toBox = layout.nodes[conn.toId];
    if (!fromBox || !toBox || fromBox.hidden || toBox.hidden) continue;
    const geom = computeConnectionPath(fromBox, toBox, conn.controlOffset);
    const color = conn.color || theme.connectionColor;
    const dash =
      conn.strokeStyle === 'solid'
        ? ''
        : conn.strokeStyle === 'dotted'
          ? ' stroke-dasharray="2 4"'
          : ' stroke-dasharray="6 5"';
    const markerEnd =
      conn.arrowHead === 'none' ? '' : ` marker-end="url(#${markerId})"`;
    const markerStart =
      conn.arrowHead === 'both' ? ` marker-start="url(#${markerId})"` : '';

    connParts.push(
      `<path d="${geom.d}" fill="none" stroke="${color}" stroke-width="1.6"${dash}${markerEnd}${markerStart} />`,
    );
    if (conn.label) {
      const lw = conn.label.length * 6.8 + 18;
      connParts.push(
        `<rect x="${(geom.midpoint.x - lw / 2).toFixed(1)}" y="${(geom.midpoint.y - 11).toFixed(1)}" width="${lw.toFixed(1)}" height="22" rx="0" fill="${theme.canvasBg}" stroke="${theme.borderStrong}" stroke-width="1" />`,
      );
      connParts.push(
        `<text x="${geom.midpoint.x.toFixed(1)}" y="${(geom.midpoint.y + 4).toFixed(1)}" text-anchor="middle" font-size="11" font-family="${escapeXml(fontPreset.nodeFont)}" fill="${theme.textPrimary}">${escapeXml(conn.label)}</text>`,
      );
    }
  }

  const nodeParts: string[] = [];
  for (const ln of Object.values(layout.nodes)) {
    if (ln.hidden) continue;
    const node = doc.nodes[ln.id];
    if (!node) continue;
    const m = measureNode(doc, node, ln.depth);
    const shape = node.style?.shape ?? 'rectangle';

    const fill =
      node.style?.fillColor ?? (ln.depth === 0 ? theme.rootFill : theme.nodeFill);
    const stroke =
      node.style?.borderColor ??
      (ln.depth === 0 ? theme.rootBorder : theme.nodeBorder);
    const textColor =
      node.style?.textColor ?? (ln.depth === 0 ? theme.rootText : theme.nodeText);

    if (shape === 'underline' || (doc.mapSkin === 'underline' && ln.depth > 0 && !node.style?.shape)) {
      if (doc.defaultLayout === 'vertical-down') {
        const uy = ln.y + ln.height - 1.75;
        nodeParts.push(
          `<line x1="${ln.x.toFixed(1)}" y1="${uy.toFixed(1)}" x2="${(ln.x + ln.width).toFixed(1)}" y2="${uy.toFixed(1)}" stroke="${ln.branchColor}" stroke-width="2.2" stroke-linecap="round" />`,
        );
      }
    } else if (shape === 'diamond') {
      const cx = ln.x + ln.width / 2;
      const cy = ln.y + ln.height / 2;
      const pts = `${cx},${ln.y} ${ln.x + ln.width},${cy} ${cx},${ln.y + ln.height} ${ln.x},${cy}`;
      nodeParts.push(
        `<polygon points="${pts}" fill="${fill}" stroke="${stroke}" stroke-width="1.25" />`,
      );
    } else {
      const rx =
        shape === 'pill'
          ? Math.round(ln.height / 2)
          : shape === 'rounded' && node.style?.shape === 'rounded'
            ? 3
            : 0;
      const dashAttr = doc.mapSkin === 'wireframe' && !node.style?.shape ? ' stroke-dasharray="4 3"' : '';
      nodeParts.push(
        `<rect x="${ln.x.toFixed(1)}" y="${ln.y.toFixed(1)}" width="${ln.width.toFixed(1)}" height="${ln.height.toFixed(1)}" rx="${rx}" fill="${fill}" stroke="${stroke}" stroke-width="${ln.depth === 0 ? 1.5 : 1}"${dashAttr} />`,
      );
    }

    const lineHeight = Math.round(m.fontSize * 1.38);
    const textBlockH = m.lines.length * lineHeight;
    const startY =
      ln.y +
      (ln.height - textBlockH - (node.tagIds.length > 0 ? 18 : 0)) / 2 +
      m.fontSize * 0.88;

    const progress =
      node.children.length > 0 ? computeTaskProgress(doc, node.id) : { total: 0, completed: 0 };
    const progressStyle = doc.taskOptions?.progressStyle ?? 'ring';
    const showInlineProgress = progress.total > 0 && progressStyle !== 'bar';
    const showInlineCheckbox = Boolean(node.task?.enabled) && !showInlineProgress;
    const hasLeftBadge = showInlineCheckbox || showInlineProgress;
    const textCenterX = ln.x + ln.width / 2 + (hasLeftBadge ? 8 : 0);

    if (showInlineProgress) {
      const cx = ln.x + 17;
      const cy = ln.y + ln.height / 2;
      const r = 5.5;
      const fraction = Math.max(0, Math.min(1, progress.completed / progress.total));
      const isComplete = fraction >= 0.999;
      nodeParts.push(
        `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r}" fill="${isComplete ? ln.branchColor : 'none'}" stroke="${isComplete ? ln.branchColor : theme.borderStrong}" stroke-width="1.5" />`,
      );
      if (!isComplete && fraction > 0) {
        const circ = 2 * Math.PI * r;
        nodeParts.push(
          `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r}" fill="none" stroke="${ln.branchColor}" stroke-width="1.8" stroke-linecap="round" stroke-dasharray="${circ.toFixed(2)}" stroke-dashoffset="${(circ * (1 - fraction)).toFixed(2)}" transform="rotate(-90 ${cx.toFixed(1)} ${cy.toFixed(1)})" />`,
        );
      }
      if (isComplete) {
        const ink = getContrastInk(ln.branchColor);
        nodeParts.push(
          `<path d="M ${(cx - 2.6).toFixed(1)} ${(cy + 0.1).toFixed(1)} L ${(cx - 0.7).toFixed(1)} ${(cy + 2).toFixed(1)} L ${(cx + 2.9).toFixed(1)} ${(cy - 2.1).toFixed(1)}" fill="none" stroke="${ink}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />`,
        );
      }
    } else if (showInlineCheckbox) {
      const isDone =
        progress.total > 0
          ? progress.completed === progress.total
          : Boolean(node.task?.completed);
      const bx = ln.x + 12;
      const by = ln.y + ln.height / 2 - 6;
      const boxRx = doc.taskOptions?.checkboxStyle === 'circle' ? 6 : 0;
      nodeParts.push(
        `<rect x="${bx.toFixed(1)}" y="${by.toFixed(1)}" width="12" height="12" rx="${boxRx}" fill="${isDone ? ln.branchColor : 'none'}" stroke="${isDone ? ln.branchColor : theme.borderStrong}" stroke-width="1.3" />`,
      );
      if (isDone) {
        const cx = bx + 6;
        const cy = by + 6;
        const ink = getContrastInk(ln.branchColor);
        nodeParts.push(
          `<path d="M ${(cx - 2.6).toFixed(1)} ${(cy + 0.1).toFixed(1)} L ${(cx - 0.7).toFixed(1)} ${(cy + 2).toFixed(1)} L ${(cx + 2.9).toFixed(1)} ${(cy - 2.1).toFixed(1)}" fill="none" stroke="${ink}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />`,
        );
      }
    }

    const nodeFontPreset = node.style?.fontPreset
      ? getFontPresetById(node.style.fontPreset)
      : fontPreset;
    const fontFam = escapeXml(ln.depth === 0 ? nodeFontPreset.rootFont : nodeFontPreset.nodeFont);
    const fontWeightNum =
      node.style?.fontWeight === 'bold'
        ? 650
        : node.style?.fontWeight === 'semibold'
          ? 600
          : node.style?.fontWeight === 'normal'
            ? 400
            : ln.depth === 0
              ? 600
              : 500;
    m.lines.forEach((line, idx) => {
      const ty = startY + idx * lineHeight;
      nodeParts.push(
        `<text x="${textCenterX.toFixed(1)}" y="${ty.toFixed(1)}" text-anchor="middle" font-size="${m.fontSize}" font-weight="${fontWeightNum}" font-family="${fontFam}" fill="${textColor}">${escapeXml(line)}</text>`,
      );
    });
  }

  // Render freehand pen & paper ink strokes
  const drawingParts: string[] = [];
  const orderedStrokes = [
    ...strokes.filter((s) => s.tool === 'highlighter'),
    ...strokes.filter((s) => s.tool !== 'highlighter'),
  ];
  for (const stroke of orderedStrokes) {
    const geom = getStrokeRenderData(stroke);
    if (!geom.d) continue;
    const color = resolveInkToneColor(stroke.tone, theme, true);
    if (geom.kind === 'fill') {
      drawingParts.push(
        `<path d="${geom.d}" fill="${color}" opacity="${geom.opacity.toFixed(2)}" />`,
      );
    } else if (geom.kind === 'pencil') {
      drawingParts.push(
        `<path d="${geom.d}" fill="none" stroke="${color}" stroke-width="${geom.strokeWidth.toFixed(2)}" stroke-linecap="round" stroke-linejoin="round" opacity="${geom.opacity.toFixed(2)}" />`,
      );
      if (geom.secondaryD) {
        drawingParts.push(
          `<path d="${geom.secondaryD}" fill="none" stroke="${color}" stroke-width="${Math.max(0.7, geom.strokeWidth * 0.55).toFixed(2)}" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="1.5 2.4" opacity="${(geom.opacity * 0.52).toFixed(2)}" />`,
        );
      }
    } else if (geom.kind === 'shape') {
      drawingParts.push(
        `<path d="${geom.d}" fill="none" stroke="${color}" stroke-width="${geom.strokeWidth.toFixed(2)}" stroke-linecap="${geom.lineCap ?? 'round'}" stroke-linejoin="${geom.lineJoin ?? 'round'}" opacity="${geom.opacity.toFixed(2)}" />`,
      );
      if (geom.secondaryD) {
        drawingParts.push(
          `<path d="${geom.secondaryD}" fill="none" stroke="${color}" stroke-width="${geom.strokeWidth.toFixed(2)}" stroke-linecap="round" stroke-linejoin="round" opacity="${geom.opacity.toFixed(2)}" />`,
        );
      }
    } else {
      const blendAttr = geom.isHighlighter
        ? ` style="mix-blend-mode:${theme.mode === 'dark' ? 'screen' : 'multiply'}"`
        : '';
      drawingParts.push(
        `<path d="${geom.d}" fill="none" stroke="${color}" stroke-width="${geom.strokeWidth.toFixed(2)}" stroke-linecap="${geom.lineCap ?? 'round'}" stroke-linejoin="${geom.lineJoin ?? 'round'}" opacity="${geom.opacity.toFixed(2)}"${blendAttr} />`,
      );
    }
  }

  let surfaceDef = '';
  let surfaceOverlay = '';
  if (doc.canvasBackground === 'dots') {
    surfaceDef = `\n    <pattern id="mf-paper-dots" width="22" height="22" patternUnits="userSpaceOnUse">\n      <circle cx="11" cy="11" r="1" fill="${theme.borderSubtle}" />\n    </pattern>`;
    surfaceOverlay = `\n  <rect x="${minX}" y="${minY}" width="${width}" height="${height}" fill="url(#mf-paper-dots)" />`;
  } else if (doc.canvasBackground === 'ruled') {
    surfaceDef = `\n    <pattern id="mf-paper-ruled" width="28" height="28" patternUnits="userSpaceOnUse">\n      <line x1="0" y1="27.5" x2="28" y2="27.5" stroke="${theme.borderSubtle}" stroke-width="1" />\n    </pattern>`;
    surfaceOverlay = `\n  <rect x="${minX}" y="${minY}" width="${width}" height="${height}" fill="url(#mf-paper-ruled)" />`;
  } else if (doc.canvasBackground === 'grid') {
    surfaceDef = `\n    <pattern id="mf-paper-grid" width="24" height="24" patternUnits="userSpaceOnUse">\n      <path d="M 24 0 L 0 0 0 24" fill="none" stroke="${theme.borderSubtle}" stroke-width="1" />\n    </pattern>`;
    surfaceOverlay = `\n  <rect x="${minX}" y="${minY}" width="${width}" height="${height}" fill="url(#mf-paper-grid)" />`;
  }

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${minX} ${minY} ${width} ${height}">`,
    `  <defs>`,
    `    <marker id="${markerId}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">`,
    `      <path d="M 1 1 L 9 5 L 1 9 z" fill="${theme.connectionColor}" />`,
    `    </marker>${surfaceDef}`,
    `  </defs>`,
    `  <rect x="${minX}" y="${minY}" width="${width}" height="${height}" fill="${theme.canvasBg}" />${surfaceOverlay}`,
    `  <g class="branches">\n    ${branchParts.join('\n    ')}\n  </g>`,
    `  <g class="connections">\n    ${connParts.join('\n    ')}\n  </g>`,
    `  <g class="nodes">\n    ${nodeParts.join('\n    ')}\n  </g>`,
    `  <g class="drawings">\n    ${drawingParts.join('\n    ')}\n  </g>`,
    `</svg>`,
  ].join('\n');
}

export async function exportToPngDataUrl(
  doc: MindDocument,
  theme: ThemeDefinition,
  scale = 2,
): Promise<string> {
  const svgString = exportToSvg(doc, theme);
  const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(svgBlob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Failed to render SVG into PNG'));
      image.src = url;
    });

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.width * scale));
    canvas.height = Math.max(1, Math.round(img.height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable');
    ctx.scale(scale, scale);
    ctx.drawImage(img, 0, 0);
    return canvas.toDataURL('image/png');
  } finally {
    URL.revokeObjectURL(url);
  }
}
