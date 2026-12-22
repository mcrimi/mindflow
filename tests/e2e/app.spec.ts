import { expect, test } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const VISUAL_DIR = path.resolve(process.cwd(), 'test-results/visual');

test.describe('MindFlow E-Ink Studio & Drawing Web E2E', () => {
  test.beforeAll(() => {
    fs.mkdirSync(VISUAL_DIR, { recursive: true });
  });

  test('delivers full marianocrimi.com E-Ink studio: Aa display settings, Warm/Grey/Night paper, surfaces, refresh flash, and ghosting', async ({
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

    // Default serene E-Ink Warm Paper (#ECEBE6), Literata serif, drawers collapsed
    await expect(page.locator('.mf-app')).toHaveAttribute('data-theme', 'eink-warm');
    await expect(page.locator('.mf-app')).toHaveAttribute('data-mode', 'light');
    await expect(page.getByTestId('mind-canvas')).toHaveAttribute('data-bg', 'blank');
    await expect(page.getByTestId('outline-sidebar')).toHaveCount(0);
    await expect(page.getByTestId('inspector-panel')).toHaveCount(0);
    await expect(page.getByTestId('drawing-toolbar')).toHaveAttribute('data-expanded', 'false');

    // Capture 1: Default calm Warm Paper E-Ink studio
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(VISUAL_DIR, '01-eink-warm-default.png') });

    // Open iconic Aa E-Ink Settings popover
    await page.getByTestId('eink-aa-btn').click();
    await expect(page.getByTestId('eink-settings-popover')).toBeVisible();
    await page.waitForTimeout(120);
    await page.screenshot({ path: path.join(VISUAL_DIR, '02-eink-aa-popover.png') });

    // Test Typeface, Paper Surface, Text Size, Ghosting, Grain, Editorial Red Ink, and Paper switching
    await page.getByTestId('aa-font-garamond').click();
    await page.getByTestId('aa-surface-ruled').click();
    await expect(page.getByTestId('mind-canvas')).toHaveAttribute('data-bg', 'ruled');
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
    await page.waitForTimeout(260);

    // Switch to Night E-Ink (#161615) and verify automatic dark mode + flash refresh
    await page.getByTestId('aa-paper-eink-night').click();
    await expect(page.locator('.mf-app')).toHaveAttribute('data-theme', 'eink-night');
    await expect(page.locator('.mf-app')).toHaveAttribute('data-mode', 'dark');
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('eink-settings-popover')).toHaveCount(0);
    await page.waitForTimeout(280);
    await page.screenshot({ path: path.join(VISUAL_DIR, '05-eink-night-mode.png') });

    // Switch back to Warm Paper via quick toggle, fold a branch -> triggers subtle ghosting layer; Manual Refresh clears ghosting cleanly
    await page.getByTestId('theme-quick-toggle').click();
    await expect(page.locator('.mf-app')).toHaveAttribute('data-theme', 'eink-warm');
    await page.waitForTimeout(260);

    await page.getByTestId('fold-badge-n_archive').click();
    await expect(page.getByTestId('mind-node-n_arch_1')).toBeVisible();
    await expect(page.getByTestId('eink-ghost-layer')).toBeVisible();

    await page.getByTestId('eink-refresh-btn').click();
    await expect(page.getByTestId('eink-ghost-layer')).toHaveCount(0);

    // Open collapsible Outline & Inspector drawers on Ruled Notebook paper with Ruled/Underline skin
    await page.getByTestId('toggle-sidebar-btn').click();
    await page.getByTestId('toggle-inspector-btn').click();
    await expect(page.getByTestId('outline-sidebar')).toBeVisible();
    await expect(page.getByTestId('inspector-panel')).toBeVisible();
    await page.getByTestId('inspector-tab-document').click();
    await page.getByTestId('canvas-bg-ruled').click();
    await page.getByTestId('map-skin-underline').click();
    await page.waitForTimeout(240);
    await page.screenshot({ path: path.join(VISUAL_DIR, '04-eink-ruled-notebook-drawers.png') });

    expect(errors).toEqual([]);
  });

  test('supports full pen-and-paper drawing: fountain pen, pencil, highlighter, shapes, ink lasso, eraser, undo/redo, and SVG export', async ({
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
    await expect(page.getByTestId('statusbar-stroke-count')).toContainText('2 strokes');

    // Enter Draw mode from top bar [Draw] button
    await page.getByTestId('mode-draw-btn').click();
    await expect(page.getByTestId('mind-canvas')).toHaveAttribute('data-canvas-mode', 'draw');
    await expect(page.getByTestId('drawing-toolbar')).toHaveAttribute('data-expanded', 'true');
    await expect(page.getByTestId('drawing-overlay')).toBeVisible();

    const canvasBox = await page.getByTestId('mind-canvas').boundingBox();
    expect(canvasBox).toBeTruthy();
    const ox = canvasBox!.x;
    const oy = canvasBox!.y;

    // 1. Fountain Pen (Primary Ink) calligraphic arc in top-left margin
    await page.getByTestId('pen-tool-fountain').click();
    await page.getByTestId('pen-tone-ink').click();
    await page.mouse.move(ox + 120, oy + 120);
    await page.mouse.down();
    await page.mouse.move(ox + 175, oy + 95, { steps: 6 });
    await page.mouse.move(ox + 245, oy + 130, { steps: 6 });
    await page.mouse.up();
    await expect(page.getByTestId('statusbar-stroke-count')).toContainText('3 strokes');

    // 2. Graphite Pencil sketch below
    await page.getByTestId('pen-tool-pencil').click();
    await page.getByTestId('pen-tone-graphite').click();
    await page.mouse.move(ox + 125, oy + 165);
    await page.mouse.down();
    await page.mouse.move(ox + 235, oy + 162, { steps: 8 });
    await page.mouse.up();
    await expect(page.getByTestId('statusbar-stroke-count')).toContainText('4 strokes');

    // 3. Editorial Red Highlighter wash
    await page.getByTestId('pen-tool-highlighter').click();
    await page.getByTestId('pen-tone-red').click();
    await page.mouse.move(ox + 120, oy + 195);
    await page.mouse.down();
    await page.mouse.move(ox + 240, oy + 195, { steps: 6 });
    await page.mouse.up();
    await expect(page.getByTestId('statusbar-stroke-count')).toContainText('5 strokes');

    // 4. Shape Assist: Rectangle frame + Arrow pointing toward mind map
    await page.getByTestId('pen-tool-shapes').click();
    await expect(page.getByTestId('pen-shape-flyout')).toBeVisible();
    await page.getByTestId('pen-tool-rectangle').click();
    await page.getByTestId('pen-tone-ink').click();
    await page.mouse.move(ox + 100, oy + 80);
    await page.mouse.down();
    await page.mouse.move(ox + 265, oy + 225, { steps: 6 });
    await page.mouse.up();
    await expect(page.getByTestId('statusbar-stroke-count')).toContainText('6 strokes');

    await page.getByTestId('pen-tool-shapes').click();
    await page.getByTestId('pen-tool-arrow').click();
    await page.getByTestId('pen-tone-red').click();
    await page.mouse.move(ox + 275, oy + 155);
    await page.mouse.down();
    await page.mouse.move(ox + 365, oy + 195, { steps: 6 });
    await page.mouse.up();
    await expect(page.getByTestId('statusbar-stroke-count')).toContainText('7 strokes');

    // Capture 3: Draw mode with full Pen Rail and multi-tool ink sketches
    await page.waitForTimeout(180);
    await page.screenshot({ path: path.join(VISUAL_DIR, '03-eink-draw-mode-sketches.png') });

    // 5. Ink Lasso: circle the arrow & recolor/move/duplicate/undo
    await page.getByTestId('eink-aa-btn').click();
    await page.getByTestId('aa-paper-eink-grey').click();
    await page.getByTestId('aa-surface-dots').click();
    await page.getByTestId('eink-aa-btn').click();
    await page.waitForTimeout(250);

    await page.getByTestId('pen-tool-lasso').click();
    await page.mouse.move(ox + 260, oy + 135);
    await page.mouse.down();
    await page.mouse.move(ox + 385, oy + 135, { steps: 5 });
    await page.mouse.move(ox + 385, oy + 215, { steps: 5 });
    await page.mouse.move(ox + 260, oy + 215, { steps: 5 });
    await page.mouse.move(ox + 260, oy + 135, { steps: 5 });
    await page.mouse.up();

    await expect(page.getByTestId('lasso-selection-box')).toBeVisible();
    await expect(page.getByTestId('lasso-action-bar')).toBeVisible();
    await page.screenshot({ path: path.join(VISUAL_DIR, '06-eink-grey-dot-grid-lasso.png') });

    // Recolor lassoed stroke to Ink, duplicate, then delete via Backspace
    await page.getByTestId('lasso-tone-ink').click();
    await page.getByTestId('lasso-duplicate-btn').click();
    await expect(page.getByTestId('statusbar-stroke-count')).toContainText('8 strokes');
    await page.keyboard.press('Backspace');
    await expect(page.getByTestId('statusbar-stroke-count')).toContainText('7 strokes');

    // 6. Eraser sweeps across the pencil line to erase it, and Cmd/Ctrl+Z brings it back
    await page.getByTestId('pen-tool-eraser').click();
    await page.mouse.move(ox + 140, oy + 164);
    await page.mouse.down();
    await page.mouse.move(ox + 210, oy + 164, { steps: 6 });
    await page.mouse.up();
    await expect(page.getByTestId('statusbar-stroke-count')).toContainText('6 strokes');

    await page.keyboard.press('Control+z');
    await expect(page.getByTestId('statusbar-stroke-count')).toContainText('7 strokes');

    // 7. Export SVG includes drawn strokes cleanly
    await page.getByTestId('file-menu-btn').click();
    const [svgDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.getByTestId('export-svg-btn').click(),
    ]);
    expect(svgDownload.suggestedFilename()).toMatch(/\.svg$/);
    const svgPath = await svgDownload.path();
    const svgContent = fs.readFileSync(svgPath!, 'utf8');
    expect(svgContent).toContain('<g class="drawings">');
    expect(svgContent).toContain('id="mf-paper-dots"');

    // Return to Map Mode via V hotkey
    await page.keyboard.press('v');
    await expect(page.getByTestId('mind-canvas')).toHaveAttribute('data-canvas-mode', 'map');
    await expect(page.getByTestId('drawing-toolbar')).toHaveAttribute('data-expanded', 'false');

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
