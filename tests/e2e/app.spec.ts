import { expect, test } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const VISUAL_DIR = path.resolve(process.cwd(), 'test-results/visual');

test.describe('MindFlow E-Ink Studio Web E2E', () => {
  test.beforeAll(() => {
    fs.mkdirSync(VISUAL_DIR, { recursive: true });
  });

  test('delivers streamlined marianocrimi.com E-Ink studio: Aa Style popover, Warm/Grey/Night paper, surfaces, refresh flash, and ghosting', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        errors.push(`console.error: ${msg.text()}`);
      }
    });

    await page.goto('/');
    await expect(page.getByTestId('mind-canvas')).toBeVisible();
    await expect(page.getByTestId('mind-node-root_main')).toBeVisible();
    await expect(page.getByTestId('eink-statusbar')).toBeVisible();

    // Default serene E-Ink Warm Paper (#ECEBE6), Literata serif, drawers collapsed, no drawing rail
    await expect(page.locator('.mf-app')).toHaveAttribute('data-theme', 'eink-warm');
    await expect(page.locator('.mf-app')).toHaveAttribute('data-mode', 'light');
    await expect(page.getByTestId('mind-canvas')).toHaveAttribute('data-bg', 'blank');
    await expect(page.getByTestId('outline-sidebar')).toHaveCount(0);
    await expect(page.getByTestId('inspector-panel')).toHaveCount(0);
    await expect(page.getByTestId('mode-draw-btn')).toHaveCount(0);

    // Capture 1: Default calm Warm Paper E-Ink studio
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(VISUAL_DIR, '01-eink-warm-default.png') });

    // Open iconic Aa Style popover
    await page.getByTestId('eink-aa-btn').click();
    await expect(page.getByTestId('eink-settings-popover')).toBeVisible();
    await page.waitForTimeout(120);
    await page.screenshot({ path: path.join(VISUAL_DIR, '02-eink-aa-popover.png') });

    // Expand E-Ink Display Physics disclosure and verify Typeface, Surface, Text Size, Red Ink
    await page.getByTestId('aa-font-garamond').click();
    await page.getByTestId('aa-surface-ruled').click();
    await expect(page.getByTestId('mind-canvas')).toHaveAttribute('data-bg', 'ruled');

    await page.getByTestId('aa-eink-display-toggle').click();
    await page.getByTestId('aa-size-large').click();
    await page.getByTestId('aa-red-ink-off').click();
    await expect(page.locator('.mf-app')).toHaveAttribute('data-editorial-red', 'off');
    await page.getByTestId('aa-red-ink-on').click();
    await expect(page.locator('.mf-app')).toHaveAttribute('data-editorial-red', 'on');
    await page.getByTestId('aa-size-medium').click();
    await page.getByTestId('aa-font-literata').click();

    // Switch to Grey Carta + Dot Grid
    await page.getByTestId('aa-paper-eink-grey').click();
    await page.getByTestId('aa-surface-dots').click();
    await expect(page.locator('.mf-app')).toHaveAttribute('data-theme', 'eink-grey');
    await expect(page.getByTestId('mind-canvas')).toHaveAttribute('data-bg', 'dots');
    await page.waitForTimeout(240);

    // Switch to Night Folio preset (#161615) and verify automatic dark mode
    await page.getByTestId('aa-preset-night-folio').click();
    await expect(page.locator('.mf-app')).toHaveAttribute('data-theme', 'eink-night');
    await expect(page.locator('.mf-app')).toHaveAttribute('data-mode', 'dark');
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('eink-settings-popover')).toHaveCount(0);
    await page.waitForTimeout(280);
    await page.screenshot({ path: path.join(VISUAL_DIR, '05-eink-night-mode.png') });

    // Switch back to Editorial Plates, unfold a branch -> subtle ghosting; StatusBar Refresh clears ghosting cleanly
    await page.getByTestId('eink-aa-btn').click();
    await page.getByTestId('aa-preset-editorial-plates').click();
    await page.keyboard.press('Escape');
    await expect(page.locator('.mf-app')).toHaveAttribute('data-theme', 'eink-warm');
    await page.waitForTimeout(260);

    await page.getByTestId('fold-badge-n_archive').click();
    await expect(page.getByTestId('mind-node-n_arch_1')).toBeVisible();
    await expect(page.getByTestId('eink-ghost-layer')).toBeVisible();

    await page.getByTestId('statusbar-refresh-btn').click();
    await expect(page.getByTestId('eink-ghost-layer')).toHaveCount(0);

    // Open collapsible Outline & simplified Inspector drawers on Ruled Manuscript preset
    await page.getByTestId('toggle-sidebar-btn').click();
    await page.getByTestId('toggle-inspector-btn').click();
    await expect(page.getByTestId('outline-sidebar')).toBeVisible();
    await expect(page.getByTestId('inspector-panel')).toBeVisible();
    await page.getByTestId('inspector-tab-document').click();
    await page.getByTestId('preset-card-ruled-manuscript').click();
    await expect(page.getByTestId('mind-canvas')).toHaveAttribute('data-bg', 'ruled');
    await expect(page.locator('.mf-app')).toHaveAttribute('data-skin', 'underline');
    await page.keyboard.press('Control+0');
    await page.waitForTimeout(240);
    await page.screenshot({ path: path.join(VISUAL_DIR, '04-eink-ruled-notebook-drawers.png') });

    expect(errors).toEqual([]);
  });

  test('makes style consistency effortless: 1-click Map Presets, Style Scope Bar propagation, Unify All Nodes, and New Map preset inheritance', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        errors.push(`console.error: ${msg.text()}`);
      }
    });

    await page.goto('/');
    await expect(page.getByTestId('mind-canvas')).toBeVisible();

    // 1. Starter map begins 100% consistent (0 stray overrides)
    await page.getByTestId('toggle-inspector-btn').click();
    await page.getByTestId('inspector-tab-document').click();
    await expect(page.getByTestId('unify-map-styles-btn')).toContainText('All Nodes Consistent');

    // Close inspector for clean full-canvas Scope Bar visual
    await page.getByTestId('toggle-inspector-btn').click();
    await page.keyboard.press('Control+0');
    await page.waitForTimeout(180);

    // 2. Edit a single node's branch color -> contextual Style Scope Bar immediately offers Branch / Same Level / Whole Map
    await page.getByTestId('mind-node-b_canvas').click();
    await page.getByTestId('quick-toolbar-color').click();
    await page.getByTestId('quick-toolbar-swatch-b22820').click();

    await expect(page.getByTestId('style-scope-bar')).toBeVisible();
    await expect(page.getByTestId('style-scope-label')).toContainText('Branch ink');
    await expect(page.getByTestId('scope-apply-branch')).toBeVisible();
    await expect(page.getByTestId('scope-apply-same-level')).toBeVisible();
    await expect(page.getByTestId('scope-apply-whole-map')).toBeVisible();

    // Capture 3: Contextual Style Scope Bar offering 1-click Whole Map consistency
    await page.waitForTimeout(140);
    await page.screenshot({ path: path.join(VISUAL_DIR, '03-eink-style-scope-bar.png') });

    // Click "Whole Map" -> propagates across every node in a single undoable step
    await page.getByTestId('scope-apply-whole-map').click();
    await expect(page.getByTestId('style-scope-bar')).toHaveCount(0);
    await expect(page.getByTestId('toast-item').last()).toContainText('whole map');

    // Verify Inspector shows every node updated, and single Ctrl+Z reverts whole-map propagation
    await page.getByTestId('toggle-inspector-btn').click();
    await page.getByTestId('inspector-tab-document').click();
    await expect(page.getByTestId('unify-map-styles-btn')).toContainText('21 custom');

    await page.keyboard.press('Control+z');
    await expect(page.getByTestId('unify-map-styles-btn')).toContainText('1 custom');

    // 3. Unify All Nodes brings the entire map back into 100% harmony in 1 click
    await page.getByTestId('unify-map-styles-btn').click();
    await expect(page.getByTestId('unify-map-styles-btn')).toContainText('All Nodes Consistent');

    // 4. Test collapsible disclosures in simplified DocumentInspector
    await page.getByTestId('insp-disclosure-typography').click();
    await expect(page.getByTestId('theme-card-eink-grey')).toBeVisible();
    await page.getByTestId('insp-disclosure-tasks').click();
    await expect(page.getByTestId('checkbox-style-circle')).toBeVisible();
    await page.getByTestId('insp-disclosure-plugins').click();
    await expect(page.getByTestId('check-updates-btn')).toBeVisible();

    // 5. Switch to Architect Mono preset -> New Map inherits Architect Mono immediately
    await page.getByTestId('preset-card-architect-mono').click();
    await expect(page.locator('.mf-app')).toHaveAttribute('data-theme', 'eink-grey');
    await expect(page.locator('.mf-app')).toHaveAttribute('data-skin', 'wireframe');
    await expect(page.getByTestId('mind-canvas')).toHaveAttribute('data-bg', 'grid');

    // Export SVG on Architect Mono verifies clean vector grid without drawings layer
    await page.getByTestId('file-menu-btn').click();
    const [svgDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.getByTestId('export-svg-btn').click(),
    ]);
    expect(svgDownload.suggestedFilename()).toMatch(/\.svg$/);
    const svgPath = await svgDownload.path();
    const svgContent = fs.readFileSync(svgPath!, 'utf8');
    expect(svgContent).toContain('id="mf-paper-grid"');
    expect(svgContent).not.toContain('<g class="drawings">');

    // Capture 6: Architect Mono preset
    await page.getByTestId('toggle-inspector-btn').click();
    await page.keyboard.press('Control+0');
    await page.waitForTimeout(220);
    await page.screenshot({ path: path.join(VISUAL_DIR, '06-eink-architect-mono.png') });

    // New Map starts immediately with Architect Mono
    await page.getByTestId('file-menu-btn').click();
    await page.getByTestId('menu-new-map-btn').click();
    await expect(page.locator('.mf-app')).toHaveAttribute('data-theme', 'eink-grey');
    await expect(page.locator('.mf-app')).toHaveAttribute('data-skin', 'wireframe');
    await expect(page.getByTestId('mind-canvas')).toHaveAttribute('data-bg', 'grid');

    // Reset default preset back to Editorial Plates cleanly
    await page.getByTestId('eink-aa-btn').click();
    await page.getByTestId('aa-preset-editorial-plates').click();

    expect(errors).toEqual([]);
  });

  test('preserves all MindNode workflows: keyboard tree, tasks, notes, tags, cross-connections, Quick Entry, plugins, and import/export', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        errors.push(`console.error: ${msg.text()}`);
      }
    });

    await page.goto('/');
    await expect(page.getByTestId('mind-canvas')).toBeVisible();
    await expect(page.getByTestId('mind-node-root_main')).toBeVisible();
    await expect(page.getByTestId('mind-node-root_main').locator('.mf-node-title')).toHaveCSS(
      'text-align',
      'center',
    );

    // Open Outline & Inspector drawers and fit map into the narrowed canvas
    await page.getByTestId('toggle-sidebar-btn').click();
    await page.getByTestId('toggle-inspector-btn').click();
    await page.keyboard.press('Control+0');
    await page.waitForTimeout(200);

    // 1. Keyboard-first mind mapping: Tab child, Enter sibling, Undo/Redo, Arrow nav
    await page.getByTestId('mind-node-root_main').click();
    await page.keyboard.press('Tab');
    const childEditor = page.locator('[data-testid^="node-editor-"]');
    await expect(childEditor).toBeVisible();
    await childEditor.fill('New Child Alpha');
    await childEditor.press('Enter');
    await expect(page.getByTestId('mind-canvas')).toContainText('New Child Alpha');

    await page.keyboard.press('Enter');
    const siblingEditor = page.locator('[data-testid^="node-editor-"]');
    await expect(siblingEditor).toBeVisible();
    await siblingEditor.fill('Sibling Beta');
    await siblingEditor.press('Enter');
    await expect(page.getByTestId('mind-canvas')).toContainText('Sibling Beta');

    await page.keyboard.press('Control+z');
    await expect(page.getByTestId('mind-canvas')).not.toContainText('Sibling Beta');
    await page.keyboard.press('Control+Shift+z');
    await expect(page.getByTestId('mind-canvas')).toContainText('Sibling Beta');

    await page.getByTestId('mind-node-root_main').click();
    await page.keyboard.press('ArrowLeft');
    await expect(page.getByTestId('mind-node-root_main')).toHaveAttribute('data-selected', 'false');

    // 2. Tasks & parent progress ring
    await expect(page.getByTestId('task-progress-b_canvas')).toHaveAttribute(
      'aria-label',
      '2 of 3 subtasks completed',
    );
    await page.getByTestId('task-checkbox-n_focus').click();
    await expect(page.getByTestId('task-progress-b_canvas')).toHaveAttribute(
      'aria-label',
      '3 of 3 subtasks completed',
    );

    // 3. Notes, Tags & Tag Filter
    await page.keyboard.press('Control+0');
    await page.waitForTimeout(200);
    await page.getByTestId('mind-node-n_themes').click();
    await page.getByTestId('inspector-tab-selection').click();
    await page.getByTestId('inspector-notes-textarea').fill('Warm, Grey & Night e-ink.');
    await expect(page.getByTestId('node-note-btn-n_themes')).toBeVisible();
    await page.getByTestId('node-note-btn-n_themes').click();
    await expect(page.getByTestId('note-popover')).toBeVisible();
    await page.keyboard.press('Escape');

    await page.getByTestId('new-tag-name-input').fill('Priority');
    await page.getByTestId('create-tag-btn').click();
    await expect(page.getByTestId('mind-node-n_themes')).toContainText('Priority');

    await page.getByTestId('inspector-tab-document').click();
    await page.getByTestId('filter-tag-Priority').click();
    await expect(page.getByTestId('mind-node-n_json')).toHaveClass(/is-dimmed/);
    await page.getByTestId('clear-tag-filter-btn').click();
    await expect(page.getByTestId('mind-node-n_json')).not.toHaveClass(/is-dimmed/);

    // 4. Cross-connection creation
    await page.getByTestId('mind-node-n_themes').click();
    await page.keyboard.press('Control+l');
    await page.getByTestId('mind-node-n_json').click();
    const newConnLabel = page.locator('[data-testid^="connection-label-"]').last();
    await expect(newConnLabel).toBeVisible();

    // 5. Focus mode & Quick Entry
    await page.getByTestId('mind-node-b_canvas').click();
    await page.keyboard.press('Control+Shift+f');
    await expect(page.getByTestId('mind-node-n_plugins')).toHaveClass(/is-dimmed/);
    await page.keyboard.press('Control+Shift+f');

    await page.getByTestId('mind-node-root_main').click();
    await page.keyboard.press('Control+Shift+e');
    await expect(page.getByTestId('quick-entry-modal')).toBeVisible();
    await page.getByTestId('quick-entry-textarea').fill('Q4 Launch\n  Perf Audit\n    [ ] Zero jank');
    await page.getByTestId('quick-entry-submit').click();
    await expect(page.getByTestId('mind-canvas')).toContainText('Zero jank');

    // 6. Command Palette, Search, Outline filter, Plugin toggle, Import & Export
    await page.keyboard.press('Control+k');
    await expect(page.getByTestId('command-palette')).toBeVisible();
    await page.getByTestId('command-palette-input').fill('Show Map Statistics');
    await page.getByTestId('command-palette-input').press('Enter');
    await expect(page.getByTestId('toast-item').last()).toContainText('nodes');

    await page.getByTestId('outline-filter-input').fill('Mermaid');
    await expect(page.getByTestId('outline-item-i_mermaid')).toBeVisible();
    await page.getByTestId('outline-item-i_mermaid').click();
    await expect(page.getByTestId('mind-node-i_mermaid')).toHaveAttribute('data-selected', 'true');
    await page.getByTestId('outline-filter-input').fill('');

    await page.getByTestId('file-menu-btn').click();
    const [opmlDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.getByTestId('export-opml-btn').click(),
    ]);
    expect(opmlDownload.suggestedFilename()).toMatch(/\.opml$/);

    const tmpMdPath = path.join(VISUAL_DIR, 'sample-import.md');
    fs.writeFileSync(
      tmpMdPath,
      '# Imported E-Ink Map\n- [ ] Imported Task A\n- Imported Note B\n',
      'utf8',
    );
    await page.getByTestId('file-menu-btn').click();
    const [fileChooser] = await Promise.all([
      page.waitForEvent('filechooser'),
      page.getByTestId('menu-import-btn').click(),
    ]);
    await fileChooser.setFiles(tmpMdPath);
    await expect(page.getByTestId('mind-canvas')).toContainText('Imported E-Ink Map');
    fs.unlinkSync(tmpMdPath);

    expect(errors).toEqual([]);
  });

  test('supports multi-node batch styling, parent style inheritance, live width resize, task inheritance, and draft autosave recovery', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        errors.push(`console.error: ${msg.text()}`);
      }
    });

    await page.goto('/');
    await expect(page.getByTestId('mind-canvas')).toBeVisible();
    await page.getByTestId('toggle-inspector-btn').click();
    await page.keyboard.press('Control+0');
    await page.waitForTimeout(200);

    // Shift-select 3 nodes and batch-apply styles
    await page.getByTestId('mind-node-n_organic').click();
    await page.getByTestId('mind-node-n_shortcuts').click({ modifiers: ['Shift'] });
    await page.getByTestId('mind-node-n_focus').click({ modifiers: ['Shift'] });

    await expect(page.getByTestId('inspector-tab-selection')).toContainText('3 Nodes');
    await expect(page.getByTestId('quick-toolbar-multi-count')).toContainText('3 selected');

    await page.getByTestId('inspector-tab-selection').click();
    await expect(page.getByTestId('multi-selection-banner')).toContainText('3 nodes selected');
    await page.getByTestId('inspector-node-font').selectOption('typewriter');
    await page.getByTestId('inspector-font-weight-bold').click();
    await page.getByTestId('inspector-fill-color-1b1b19').click();

    for (const id of ['n_organic', 'n_shortcuts', 'n_focus']) {
      const loc = page.getByTestId(`mind-node-${id}`);
      await expect(loc).toHaveCSS('font-weight', '650');
      await expect(loc).toHaveCSS('background-color', 'rgb(27, 27, 25)');
    }

    // Child created under styled parent inherits style
    await page.getByTestId('mind-node-n_organic').click();
    await page.keyboard.press('Tab');
    const inheritedEditor = page.locator('[data-testid^="node-editor-"]');
    await expect(inheritedEditor).toBeVisible();
    const inheritedId = (await inheritedEditor.getAttribute('data-testid'))!.replace(
      'node-editor-',
      '',
    );
    await inheritedEditor.fill('Inherited E-Ink Child');
    await inheritedEditor.press('Enter');
    const inheritedNode = page.getByTestId(`mind-node-${inheritedId}`);
    await expect(inheritedNode).toHaveCSS('font-weight', '650');
    await expect(inheritedNode).toHaveCSS('background-color', 'rgb(27, 27, 25)');

    // Task parent creates single progress ring + inherits task
    await page.keyboard.press('Control+0');
    await page.waitForTimeout(200);
    await page.getByTestId('mind-node-n_json').click();
    await page.keyboard.press('Tab');
    const taskEd = page.locator('[data-testid^="node-editor-"]');
    await expect(taskEd).toBeVisible();
    await taskEd.fill('Subtask One');
    await taskEd.press('Enter');
    await expect(page.getByTestId('task-checkbox-n_json')).toHaveCount(0);
    await expect(page.getByTestId('task-progress-n_json')).toBeVisible();

    // Unsaved edit + reload recovers automatically from temp autosave
    await page.getByTestId('mind-node-n_organic').dblclick();
    const ed = page.getByTestId('node-editor-n_organic');
    await expect(ed).toBeVisible();
    await ed.fill('Autosaved E-Ink Note');
    await ed.press('Enter');
    await page.waitForTimeout(900);
    await page.reload();
    await expect(page.getByTestId('mind-node-n_organic')).toContainText('Autosaved E-Ink Note');
    await expect(page.getByTestId('toast-item').last()).toContainText('Recovered unsaved draft');

    expect(errors).toEqual([]);
  });
});
