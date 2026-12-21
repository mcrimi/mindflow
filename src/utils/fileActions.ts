import { importFromFreemind } from '../io/freemind';
import { exportToMarkdown, importFromMarkdown } from '../io/markdown';
import { importFromMindNode } from '../io/mindnode';
import { exportToOpml, importFromOpml } from '../io/opml';
import {
  base64ToUint8Array,
  getDesktopBridge,
  pickBrowserFile,
  triggerBrowserDataUrlDownload,
  triggerBrowserDownload,
} from '../io/platform';
import { deserializeDocument, serializeDocument } from '../io/serializer';
import { exportToPngDataUrl, exportToSvg } from '../io/svgExport';
import { getThemeById } from '../model/defaults';
import { MindDocument } from '../model/types';
import { pluginRegistry } from '../plugins/registry';
import { useMindStore } from '../store/useMindStore';
import { clearRecoveryState } from './recovery';

function safeSlug(title: string): string {
  return (
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') || 'mindmap'
  );
}

export async function parseImportedTextOrBuffer(
  filename: string,
  payload: { textContent?: string; arrayBuffer?: ArrayBuffer },
): Promise<MindDocument> {
  const lower = filename.toLowerCase();
  const baseName = filename.replace(/\.[^.]+$/, '');

  // Check plugin-registered custom importers first
  const pluginImporters = pluginRegistry.getSnapshot().importers;
  if (payload.textContent !== undefined) {
    for (const imp of pluginImporters) {
      if (imp.extensions.some((ext) => lower.endsWith(ext.toLowerCase()))) {
        return imp.importDocument(payload.textContent, filename);
      }
    }
  }

  if (lower.endsWith('.mindflow.json') || lower.endsWith('.json')) {
    return deserializeDocument(payload.textContent ?? '');
  }
  if (lower.endsWith('.opml') || lower.endsWith('.xml')) {
    return importFromOpml(payload.textContent ?? '', baseName);
  }
  if (lower.endsWith('.mm')) {
    return importFromFreemind(payload.textContent ?? '', baseName);
  }
  if (lower.endsWith('.mindnode')) {
    if (payload.arrayBuffer) {
      return importFromMindNode(payload.arrayBuffer, baseName);
    }
    return importFromMindNode(payload.textContent ?? '', baseName);
  }
  return importFromMarkdown(payload.textContent ?? '', baseName);
}

export async function openMapAction(): Promise<void> {
  const store = useMindStore.getState();
  const bridge = getDesktopBridge();

  try {
    if (bridge) {
      const res = await bridge.openFileDialog();
      if (!res) return;
      const doc = deserializeDocument(res.content);
      store.setDocument(doc, { filePath: res.filePath, resetHistory: true, dirty: false });
      store.addRecentFile(res.filePath);
      void clearRecoveryState();
      store.pushToast(`Opened ${doc.title}`, 'success');
      return;
    }

    const file = await pickBrowserFile('.json,.mindflow.json');
    if (!file) return;
    const text = await file.text();
    const doc = deserializeDocument(text);
    store.setDocument(doc, { filePath: file.name, resetHistory: true, dirty: false });
    void clearRecoveryState();
    store.pushToast(`Opened ${file.name}`, 'success');
  } catch (err) {
    store.pushToast(err instanceof Error ? err.message : 'Failed to open file', 'error');
  }
}

export async function openRecentMapAction(filePath: string): Promise<void> {
  const store = useMindStore.getState();
  const bridge = getDesktopBridge();
  if (!bridge) return;
  try {
    const content = await bridge.readFile(filePath);
    const doc = deserializeDocument(content);
    store.setDocument(doc, { filePath, resetHistory: true, dirty: false });
    store.addRecentFile(filePath);
    void clearRecoveryState();
    store.pushToast(`Opened ${doc.title}`, 'success');
  } catch (err) {
    store.pushToast(err instanceof Error ? err.message : 'Could not open recent file', 'error');
  }
}

export async function saveMapAction(saveAs = false): Promise<boolean> {
  const store = useMindStore.getState();
  const bridge = getDesktopBridge();
  const docWithViewport: MindDocument = {
    ...store.document,
    viewport: store.viewport,
  };
  const json = serializeDocument(docWithViewport);
  const defaultFile = `${safeSlug(docWithViewport.title)}.mindflow.json`;

  try {
    if (bridge) {
      if (!saveAs && store.filePath) {
        await bridge.writeFile(store.filePath, json);
        store.markSaved(store.filePath);
        void clearRecoveryState();
        store.pushToast('Saved', 'success');
        return true;
      }
      const res = await bridge.saveFileDialog(defaultFile, json);
      if (!res) return false;
      store.markSaved(res.filePath);
      void clearRecoveryState();
      store.pushToast('Saved map to disk', 'success');
      return true;
    }

    triggerBrowserDownload(defaultFile, json, 'application/json');
    store.markSaved(defaultFile);
    void clearRecoveryState();
    store.pushToast(`Downloaded ${defaultFile}`, 'success');
    return true;
  } catch (err) {
    store.pushToast(err instanceof Error ? err.message : 'Failed to save file', 'error');
    return false;
  }
}

export async function importMapAction(): Promise<void> {
  const store = useMindStore.getState();
  const bridge = getDesktopBridge();

  try {
    if (bridge) {
      const res = await bridge.importFileDialog();
      if (!res) return;
      const buf = res.base64Content
        ? (base64ToUint8Array(res.base64Content).buffer as ArrayBuffer)
        : undefined;
      const doc = await parseImportedTextOrBuffer(res.name, {
        textContent: res.textContent,
        arrayBuffer: buf,
      });
      store.setDocument(doc, { filePath: null, resetHistory: true, dirty: true });
      store.pushToast(`Imported ${res.name}`, 'success');
      return;
    }

    const file = await pickBrowserFile('.mindnode,.opml,.md,.markdown,.mm,.txt,.json');
    if (!file) return;
    const isBinary = file.name.toLowerCase().endsWith('.mindnode');
    const doc = await parseImportedTextOrBuffer(
      file.name,
      isBinary ? { arrayBuffer: await file.arrayBuffer() } : { textContent: await file.text() },
    );
    store.setDocument(doc, { filePath: null, resetHistory: true, dirty: true });
    store.pushToast(`Imported ${file.name}`, 'success');
  } catch (err) {
    store.pushToast(err instanceof Error ? err.message : 'Import failed', 'error');
  }
}

export async function exportMapAction(
  format: 'markdown' | 'opml' | 'svg' | 'png' | 'pdf' | string,
): Promise<void> {
  const store = useMindStore.getState();
  const bridge = getDesktopBridge();
  const doc = store.document;
  const slug = safeSlug(doc.title);
  const theme = getThemeById(doc.themeId, pluginRegistry.getThemes());

  try {
    if (format === 'markdown') {
      const content = exportToMarkdown(doc);
      if (bridge) {
        const res = await bridge.exportFileDialog(
          `${slug}.md`,
          [{ name: 'Markdown', extensions: ['md'] }],
          content,
        );
        if (res) store.pushToast('Exported Markdown', 'success');
      } else {
        triggerBrowserDownload(`${slug}.md`, content, 'text/markdown;charset=utf-8');
        store.pushToast(`Exported ${slug}.md`, 'success');
      }
      return;
    }

    if (format === 'opml') {
      const content = exportToOpml(doc);
      if (bridge) {
        const res = await bridge.exportFileDialog(
          `${slug}.opml`,
          [{ name: 'OPML Outline', extensions: ['opml'] }],
          content,
        );
        if (res) store.pushToast('Exported OPML', 'success');
      } else {
        triggerBrowserDownload(`${slug}.opml`, content, 'text/xml;charset=utf-8');
        store.pushToast(`Exported ${slug}.opml`, 'success');
      }
      return;
    }

    if (format === 'svg') {
      const svg = exportToSvg(doc, theme);
      if (bridge) {
        const res = await bridge.exportFileDialog(
          `${slug}.svg`,
          [{ name: 'SVG Vector', extensions: ['svg'] }],
          svg,
        );
        if (res) store.pushToast('Exported SVG vector', 'success');
      } else {
        triggerBrowserDownload(`${slug}.svg`, svg, 'image/svg+xml;charset=utf-8');
        store.pushToast(`Exported ${slug}.svg`, 'success');
      }
      return;
    }

    if (format === 'png') {
      const dataUrl = await exportToPngDataUrl(doc, theme, 2);
      if (bridge) {
        const res = await bridge.exportFileDialog(
          `${slug}.png`,
          [{ name: 'PNG Image', extensions: ['png'] }],
          dataUrl,
          'base64',
        );
        if (res) store.pushToast('Exported 2× PNG image', 'success');
      } else {
        triggerBrowserDataUrlDownload(`${slug}.png`, dataUrl);
        store.pushToast(`Exported ${slug}.png`, 'success');
      }
      return;
    }

    if (format === 'pdf') {
      if (bridge) {
        const res = await bridge.exportPdfDialog(`${slug}.pdf`);
        if (res) store.pushToast('Exported PDF', 'success');
      } else {
        window.print();
      }
      return;
    }

    // Plugin custom exporter
    const pluginExp = pluginRegistry
      .getSnapshot()
      .exporters.find((e) => e.id === format);
    if (pluginExp) {
      const output = pluginExp.exportDocument(doc);
      const ext = pluginExp.extension.replace(/^\./, '');
      const text =
        typeof output === 'string' ? output : new TextDecoder().decode(output);
      if (bridge) {
        const res = await bridge.exportFileDialog(
          `${slug}.${ext}`,
          [{ name: pluginExp.label, extensions: [ext] }],
          text,
        );
        if (res) store.pushToast(`Exported ${pluginExp.label}`, 'success');
      } else {
        triggerBrowserDownload(
          `${slug}.${ext}`,
          output,
          pluginExp.mimeType ?? 'text/plain;charset=utf-8',
        );
        store.pushToast(`Exported ${slug}.${ext}`, 'success');
      }
    }
  } catch (err) {
    store.pushToast(err instanceof Error ? err.message : 'Export failed', 'error');
  }
}
