import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';
import { importFromFreemind } from '../../src/io/freemind';
import { exportToMarkdown, importFromMarkdown } from '../../src/io/markdown';
import { importFromMindNode } from '../../src/io/mindnode';
import { exportToOpml, importFromOpml } from '../../src/io/opml';
import { deserializeDocument, serializeDocument } from '../../src/io/serializer';
import { exportToSvg } from '../../src/io/svgExport';
import { BUILTIN_THEMES } from '../../src/model/defaults';
import { createSampleDocument } from '../../src/model/sampleDocument';

describe('io serializers, importers, and exporters', () => {
  it('roundtrips .mindflow.json and rejects malformed JSON', () => {
    const sample = createSampleDocument();
    const raw = serializeDocument(sample);
    const parsed = deserializeDocument(raw);

    expect(parsed.title).toBe(sample.title);
    expect(parsed.roots).toEqual(sample.roots);
    expect(Object.keys(parsed.nodes)).toHaveLength(Object.keys(sample.nodes).length);
    expect(Object.keys(parsed.connections)).toHaveLength(1);

    expect(() => deserializeDocument('{not json')).toThrow();
    expect(() => deserializeDocument(JSON.stringify({ version: 99 }))).toThrow();
  });

  it('roundtrips Markdown with headings, tasks, tags, notes, and multiple roots', () => {
    const md = `# Product Roadmap
> Top-level strategy note
- [ ] Core Architecture #core
  - Layout Engine
  - [x] Export SVG #design
- Marketing

# Quick Ideas
- Podcast episode
`;
    const imported = importFromMarkdown(md);
    expect(imported.roots).toHaveLength(2);
    const root1 = imported.nodes[imported.roots[0]];
    expect(root1.title).toBe('Product Roadmap');
    expect(root1.notes).toBe('Top-level strategy note');
    expect(root1.children).toHaveLength(2);

    const exported = exportToMarkdown(imported);
    expect(exported).toContain('# Product Roadmap');
    expect(exported).toContain('- [ ] Core Architecture #core');
    expect(exported).toContain('- [x] Export SVG #design');
    expect(exported).toContain('# Quick Ideas');
  });

  it('roundtrips OPML 2.0 preserving notes and task status', () => {
    const sample = createSampleDocument();
    const xml = exportToOpml(sample);
    expect(xml).toContain('<opml version="2.0">');
    expect(xml).toContain('_status="checked"');

    const imported = importFromOpml(xml);
    expect(imported.title).toBe(sample.title);
    expect(imported.roots).toHaveLength(sample.roots.length);
    const allImported = Object.values(imported.nodes);
    expect(allImported.some((n) => n.task?.completed === true)).toBe(true);
    expect(allImported.some((n) => Boolean(n.notes))).toBe(true);
  });

  it('imports FreeMind (.mm) XML maps', () => {
    const mm = `<?xml version="1.0" encoding="UTF-8"?>
<map version="1.0.1">
  <node TEXT="FreeMind Root">
    <node TEXT="Left Idea" POSITION="left" FOLDED="true">
      <node TEXT="Sub Idea" />
    </node>
    <node TEXT="Right Idea" POSITION="right">
      <richcontent TYPE="NOTE"><html><body>Note body</body></html></richcontent>
    </node>
  </node>
</map>`;
    const doc = importFromFreemind(mm);
    const root = doc.nodes[doc.roots[0]];
    expect(root.title).toBe('FreeMind Root');
    expect(root.children).toHaveLength(2);
    expect(doc.nodes[root.children[0]].side).toBe('left');
    expect(doc.nodes[root.children[0]].folded).toBe(true);
    expect(doc.nodes[root.children[1]].notes).toContain('Note body');
  });

  it('imports legacy .mindnode ZIP archive with contents.xml and explains binary-only archives', async () => {
    const contentsXml = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>mindMap</key>
  <dict>
    <key>mainNodes</key>
    <array>
      <dict>
        <key>title</key>
        <dict><key>text</key><string>Imported MindNode Map</string></dict>
        <key>location</key>
        <string>{0, 0}</string>
        <key>subnodes</key>
        <array>
          <dict>
            <key>title</key>
            <dict><key>text</key><string>Child Task</string></dict>
            <key>note</key>
            <dict><key>text</key><string>Carried over note</string></dict>
            <key>task</key>
            <dict><key>state</key><integer>1</integer></dict>
          </dict>
        </array>
      </dict>
    </array>
  </dict>
</dict>
</plist>`;

    const zip = new JSZip();
    zip.file('MyMap.mindnode/contents.xml', contentsXml);
    const buf = await zip.generateAsync({ type: 'arraybuffer' });

    const doc = await importFromMindNode(buf);
    expect(doc.title).toBe('Imported MindNode Map');
    const root = doc.nodes[doc.roots[0]];
    expect(root.children).toHaveLength(1);
    const child = doc.nodes[root.children[0]];
    expect(child.title).toBe('Child Task');
    expect(child.notes).toBe('Carried over note');
    expect(child.task).toEqual({ enabled: true, completed: true });

    const binaryZip = new JSZip();
    binaryZip.file('Store.sqlite', 'binary');
    const binaryBuf = await binaryZip.generateAsync({ type: 'arraybuffer' });
    await expect(importFromMindNode(binaryBuf)).rejects.toThrow(/OPML/i);
  });

  it('exports valid standalone SVG with nodes, branches, and connections', () => {
    const sample = createSampleDocument();
    const svg = exportToSvg(sample, BUILTIN_THEMES[0]);
    expect(svg.startsWith('<svg')).toBe(true);
    expect(svg).toContain('Product Architecture &amp; Q3 Plan');
    expect(svg).toContain('Extensible commands');
    expect(svg).toContain('</svg>');
  });

  it('roundtrips typography, map skins, spacing density, task options, and hydrates legacy v1 docs', () => {
    const sample = createSampleDocument();
    const rootId = sample.roots[0];
    const firstChildId = sample.nodes[rootId].children[0];
    const customized = {
      ...sample,
      fontPreset: 'garamond' as const,
      mapSkin: 'tinted-pills' as const,
      density: 'airy' as const,
      taskOptions: {
        checkboxStyle: 'diamond' as const,
        taskMode: 'workflow' as const,
        progressStyle: 'pill' as const,
        autoCompleteParent: true,
        strikethroughCompleted: false,
        dimCompleted: false,
      },
      nodes: {
        ...sample.nodes,
        [firstChildId]: {
          ...sample.nodes[firstChildId],
          task: {
            enabled: true,
            completed: false,
            status: 'in-progress' as const,
          },
        },
      },
    };

    const parsed = deserializeDocument(serializeDocument(customized));
    expect(parsed.fontPreset).toBe('garamond');
    expect(parsed.mapSkin).toBe('tinted-pills');
    expect(parsed.density).toBe('airy');
    expect(parsed.taskOptions).toEqual(customized.taskOptions);
    expect(parsed.nodes[firstChildId].task?.status).toBe('in-progress');
    expect(parsed.strokes?.length).toBeGreaterThan(0);

    // Legacy document without new optional keys or with old theme/bg ids migrates cleanly
    const legacyRaw = JSON.parse(serializeDocument(sample)) as Record<string, unknown>;
    legacyRaw.themeId = 'monochrome';
    legacyRaw.canvasBackground = 'cosmos';
    delete legacyRaw.fontPreset;
    delete legacyRaw.mapSkin;
    delete legacyRaw.density;
    delete legacyRaw.taskOptions;
    delete legacyRaw.strokes;

    const hydrated = deserializeDocument(JSON.stringify(legacyRaw));
    expect(hydrated.themeId).toBe('eink-night');
    expect(hydrated.canvasBackground).toBe('dots');
    expect(hydrated.fontPreset).toBe('literata');
    expect(hydrated.mapSkin).toBe('cards');
    expect(hydrated.density).toBe('balanced');
    expect(hydrated.smartLayout).toBe(true);
    expect(hydrated.strokes).toEqual([]);
    expect(hydrated.taskOptions).toEqual({
      checkboxStyle: 'square',
      taskMode: 'simple',
      progressStyle: 'ring',
      autoCompleteParent: false,
      strikethroughCompleted: true,
      dimCompleted: true,
    });
  });

  it('roundtrips E-Ink Warm paper, notebook surfaces, and freehand strokes in SVG export', () => {
    const sample = createSampleDocument();
    expect(sample.themeId).toBe('eink-warm');
    expect(sample.canvasBackground).toBe('blank');
    expect(sample.smartLayout).toBe(true);

    const ruledDoc = { ...sample, smartLayout: false, canvasBackground: 'ruled' as const };
    const parsedRuled = deserializeDocument(serializeDocument(ruledDoc));
    expect(parsedRuled.smartLayout).toBe(false);
    expect(parsedRuled.canvasBackground).toBe('ruled');

    const warmTheme = BUILTIN_THEMES.find((t) => t.id === 'eink-warm')!;
    const ruledSvg = exportToSvg(ruledDoc, warmTheme);
    expect(ruledSvg).toContain('id="mf-paper-ruled"');
    expect(ruledSvg).toContain('<g class="drawings">');
    expect(ruledSvg).toContain('#ECEBE6');
  });
});
