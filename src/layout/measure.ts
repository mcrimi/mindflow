import { getFontPresetById } from '../model/defaults';
import { computeTaskProgress } from '../model/graph';
import { MindDocument, MindNode } from '../model/types';

export interface NodeMeasurement {
  width: number;
  height: number;
  lines: string[];
  fontSize: number;
}

export const MIN_CUSTOM_NODE_WIDTH = 60;
export const MAX_CUSTOM_NODE_WIDTH = 560;

export function stripMarkdownFormatting(text: string): string {
  return text
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/(\*\*|__)(.*?)\1/g, '$2')
    .replace(/(\*|_)(.*?)\1/g, '$2')
    .replace(/`([^`]+)`/g, '$1');
}

let measureCanvasCtx: CanvasRenderingContext2D | null | undefined;

function getMeasureContext(): CanvasRenderingContext2D | null {
  if (measureCanvasCtx !== undefined) return measureCanvasCtx;
  if (
    typeof document === 'undefined' ||
    (typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent))
  ) {
    measureCanvasCtx = null;
    return null;
  }
  try {
    const canvas = document.createElement('canvas');
    measureCanvasCtx = canvas.getContext('2d');
  } catch {
    measureCanvasCtx = null;
  }
  return measureCanvasCtx;
}

function estimateTextPxFallback(text: string, fontSize: number, isMono: boolean): number {
  if (isMono) return text.length * fontSize * 0.62;
  let units = 0;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (ch === 'i' || ch === 'l' || ch === 'I' || ch === '!' || ch === '.' || ch === ',' || ch === ':' || ch === ';') {
      units += 0.30;
    } else if (ch === 'f' || ch === 'j' || ch === 'r' || ch === 't' || ch === ' ') {
      units += 0.36;
    } else if (ch === 'm' || ch === 'w' || ch === 'M' || ch === 'W') {
      units += 0.84;
    } else if (ch >= 'A' && ch <= 'Z') {
      units += 0.67;
    } else {
      units += 0.56;
    }
  }
  return units * fontSize;
}

function measureTextPx(
  text: string,
  fontSize: number,
  fontWeight: number,
  fontFamily: string,
  isMono: boolean,
): number {
  if (!text) return 0;
  const ctx = getMeasureContext();
  if (ctx) {
    try {
      ctx.font = `${fontWeight} ${fontSize}px ${fontFamily}`;
      const measured = ctx.measureText(text).width;
      if (Number.isFinite(measured) && measured > 0) {
        return measured;
      }
    } catch {
      // fall through to heuristic fallback
    }
  }
  return estimateTextPxFallback(text, fontSize, isMono);
}

function wrapTextLinesByPx(
  text: string,
  maxLinePx: number,
  measure: (s: string) => number,
): { lines: string[]; maxWidthPx: number } {
  const clean = stripMarkdownFormatting(text || 'New Topic').trim() || 'New Topic';
  const paragraphs = clean.split(/\r?\n/);
  const lines: string[] = [];
  let maxWidthPx = 0;

  const pushLine = (line: string) => {
    lines.push(line);
    const w = measure(line);
    if (w > maxWidthPx) maxWidthPx = w;
  };

  for (const para of paragraphs) {
    const words = para.split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push('');
      continue;
    }
    let current = '';
    for (const word of words) {
      if (!current) {
        if (measure(word) > maxLinePx && word.length > 1) {
          let chunk = '';
          for (const ch of word) {
            if (chunk && measure(chunk + ch) > maxLinePx) {
              pushLine(chunk);
              chunk = ch;
            } else {
              chunk += ch;
            }
          }
          current = chunk;
        } else {
          current = word;
        }
      } else {
        const candidate = `${current} ${word}`;
        if (measure(candidate) <= maxLinePx) {
          current = candidate;
        } else {
          pushLine(current);
          if (measure(word) > maxLinePx && word.length > 1) {
            let chunk = '';
            for (const ch of word) {
              if (chunk && measure(chunk + ch) > maxLinePx) {
                pushLine(chunk);
                chunk = ch;
              } else {
                chunk += ch;
              }
            }
            current = chunk;
          } else {
            current = word;
          }
        }
      }
    }
    if (current) pushLine(current);
  }

  if (lines.length === 0) {
    pushLine('New Topic');
  }

  return { lines, maxWidthPx };
}

const nodeMeasureCache = new WeakMap<MindNode, Map<string, NodeMeasurement>>();

export function measureNode(
  doc: MindDocument,
  node: MindNode,
  depth: number,
  extra: { decoratorCount?: number } = {},
): NodeMeasurement {
  const progress =
    node.children.length > 0 ? computeTaskProgress(doc, node.id) : { total: 0, completed: 0 };
  const progressStyle = doc.taskOptions?.progressStyle ?? 'ring';
  const hasProgressWidget = progress.total > 0 && progressStyle !== 'bar';
  const isUnderline =
    depth > 0 &&
    (node.style?.shape ? node.style.shape === 'underline' : doc.mapSkin === 'underline');
  const tagKey = node.tagIds
    .map((tid) => doc.tags[tid]?.name ?? tid)
    .join(',');
  const resolvedFontPreset = node.style?.fontPreset ?? doc.fontPreset ?? 'literata';
  const cacheKey = `${depth}|${resolvedFontPreset}|${isUnderline ? 'u' : doc.mapSkin ?? 'cards'}|${hasProgressWidget ? progressStyle : '0'}|${extra.decoratorCount ?? 0}|${tagKey}`;

  let perNode = nodeMeasureCache.get(node);
  const cached = perNode?.get(cacheKey);
  if (cached) return cached;

  const fontSize =
    node.style?.fontSize ?? (depth === 0 ? 17 : depth === 1 ? 14 : 13.5);
  const fontWeight =
    node.style?.fontWeight === 'bold'
      ? 650
      : node.style?.fontWeight === 'semibold'
        ? 600
        : node.style?.fontWeight === 'normal'
          ? 400
          : depth === 0
            ? 650
            : depth === 1
              ? 600
              : 500;
  const fontPreset = getFontPresetById(resolvedFontPreset);
  const fontFamily = depth === 0 ? fontPreset.rootFont : fontPreset.nodeFont;
  const isMono = resolvedFontPreset === 'ibm-mono' || resolvedFontPreset === 'typewriter';

  const hasOwnTask = Boolean(node.task?.enabled);
  const showInlineProgress = hasProgressWidget;
  const showInlineCheckbox = hasOwnTask && !showInlineProgress;
  const progressWidth = showInlineProgress ? (progressStyle === 'pill' ? 36 : 22) : 0;
  const hasNotes = Boolean(node.notes && node.notes.trim().length > 0);
  const hasSticker = Boolean(node.sticker);

  const horizPadding = depth === 0 ? 35 : isUnderline ? 14 : 26;
  const widgetWidth =
    (showInlineCheckbox ? 22 : 0) +
    progressWidth +
    (hasSticker ? 20 : 0) +
    (hasNotes ? 18 : 0);

  const customWidth =
    typeof node.style?.width === 'number' && Number.isFinite(node.style.width)
      ? Math.max(MIN_CUSTOM_NODE_WIDTH, Math.min(MAX_CUSTOM_NODE_WIDTH, Math.round(node.style.width)))
      : undefined;

  const maxTextWidth = customWidth
    ? Math.max(28, customWidth - horizPadding - widgetWidth)
    : depth === 0
      ? 310
      : 245;

  const measure = (s: string) => measureTextPx(s, fontSize, fontWeight, fontFamily, isMono);
  const { lines, maxWidthPx } = wrapTextLinesByPx(node.title, maxTextWidth, measure);
  const textWidth = Math.ceil(maxWidthPx) + 12;

  const minWidth = depth === 0 ? 116 : isUnderline ? 44 : 74;
  let width = customWidth
    ? Math.max(minWidth, Math.max(customWidth, widgetWidth + horizPadding + 28))
    : Math.max(minWidth, Math.min(340, textWidth + horizPadding + widgetWidth));

  const lineHeight = isUnderline
    ? Math.round(fontSize * 1.38)
    : Math.ceil(fontSize * 1.48);
  let height = lines.length * lineHeight + (depth === 0 ? 28 : isUnderline ? 14 : 20);

  if (node.tagIds.length > 0) {
    height += isUnderline ? 22 : 24;
    if (!customWidth) {
      const tagRowW = node.tagIds.reduce((sum, tid) => {
        const name = doc.tags[tid]?.name ?? 'Tag';
        return sum + Math.ceil(name.length * 7) + 24;
      }, 0);
      width = Math.max(width, Math.min(320, tagRowW + (isUnderline ? 12 : 26)));
    }
  }

  if (node.image?.src) {
    const imgW = Math.min(240, Math.max(80, node.image.width || 160));
    const imgH = node.image.height ?? Math.round(imgW * 0.62);
    if (!customWidth) {
      width = Math.max(width, imgW + (isUnderline ? 12 : 24));
    }
    height += imgH + 10;
  }

  if ((extra.decoratorCount ?? 0) > 0) {
    height += 18;
  }

  if (node.style?.shape === 'diamond') {
    width += 22;
    height += 14;
  }

  const result: NodeMeasurement = { width, height, lines, fontSize };
  if (!perNode) {
    perNode = new Map();
    nodeMeasureCache.set(node, perNode);
  }
  if (perNode.size > 8) perNode.clear();
  perNode.set(cacheKey, result);
  return result;
}
