import { expect, test } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const VISUAL_DIR = path.resolve(process.cwd(), 'test-results/visual');

test.describe('MindFlow Web E2E', () => {
  test.beforeAll(() => {
    fs.mkdirSync(VISUAL_DIR, { recursive: true });
  });

  test('covers full MindNode workflows, shortcuts, themes, plugins, import/export, and visual captures', async ({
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

    // 1. Capture Obsidian Dark default view
    await page.screenshot({ path: path.join(VISUAL_DIR, '01-obsidian-dark.png') });

    // 2. Keyboard-first mind mapping: Tab adds child, Enter adds sibling, Undo/Redo, Arrow navigation
    await page.getByTestId('mind-node-root_main').click();
    await page.keyboard.press('Tab');
    const childEditor = page.locator('[data-testid^="node-editor-"]');
    await expect(childEditor).toBeVisible();
    await expect(childEditor).toHaveCSS('text-align', 'center');
    await childEditor.fill('New Child Alpha');
    await childEditor.press('Enter');
    await expect(page.getByTestId('mind-canvas')).toContainText('New Child Alpha');

    await page.keyboard.press('Enter');
    const siblingEditor = page.locator('[data-testid^="node-editor-"]');
    await expect(siblingEditor).toBeVisible();
    await siblingEditor.fill('Sibling Beta');
    await siblingEditor.press('Enter');
    await expect(page.getByTestId('mind-canvas')).toContainText('Sibling Beta');

    // Undo and redo
    await page.keyboard.press('Control+z');
    await expect(page.getByTestId('mind-canvas')).not.toContainText('Sibling Beta');
    await page.keyboard.press('Control+Shift+z');
    await expect(page.getByTestId('mind-canvas')).toContainText('Sibling Beta');

    // Spatial navigation via Arrow keys
    await page.getByTestId('mind-node-root_main').click();
    await expect(page.getByTestId('mind-node-root_main')).toHaveAttribute('data-selected', 'true');
    await page.keyboard.press('ArrowLeft');
    await expect(page.getByTestId('mind-node-root_main')).toHaveAttribute('data-selected', 'false');

    // 3. Tasks & automatic parent progress ring update
    await expect(page.getByTestId('task-progress-b_canvas')).toHaveAttribute(
      'aria-label',
      '2 of 3 subtasks completed',
    );
    await page.getByTestId('task-checkbox-n_focus').click();
    await expect(page.getByTestId('task-progress-b_canvas')).toHaveAttribute(
      'aria-label',
      '3 of 3 subtasks completed',
    );

    // 4. Notes editor + NotePopover
    await page.getByTestId('mind-node-n_themes').click();
    await page.getByTestId('inspector-tab-selection').click();
    await page.getByTestId('inspector-notes-textarea').fill('Curated dark & light palettes.');
    await expect(page.getByTestId('node-note-btn-n_themes')).toBeVisible();
    await page.getByTestId('node-note-btn-n_themes').click();
    await expect(page.getByTestId('note-popover')).toBeVisible();
    await page.keyboard.press('Escape');

    // 5. Visual Tags creation, assignment & tag filter
    await page.getByTestId('new-tag-name-input').fill('Priority');
    await page.getByTestId('create-tag-btn').click();
    await expect(page.getByTestId('mind-node-n_themes')).toContainText('Priority');

    await page.getByTestId('inspector-tab-document').click();
    await page.getByTestId('filter-tag-Priority').click();
    await expect(page.getByTestId('mind-node-n_json')).toHaveClass(/is-dimmed/);
    await expect(page.getByTestId('mind-node-n_themes')).not.toHaveClass(/is-dimmed/);
    await page.getByTestId('clear-tag-filter-btn').click();
    await expect(page.getByTestId('mind-node-n_json')).not.toHaveClass(/is-dimmed/);

    // 6. Cross-connection creation & label editing
    await page.getByTestId('mind-node-n_themes').click();
    await page.keyboard.press('Control+l');
    await page.getByTestId('mind-node-n_json').click();
    const newConnLabel = page.locator('[data-testid^="connection-label-"]').last();
    await expect(newConnLabel).toBeVisible();
    await newConnLabel.dblclick();
    const connInput = page.locator('[data-testid^="connection-label-input-"]');
    await connInput.fill('Syncs theme');
    await connInput.press('Enter');
    await expect(page.getByTestId('mind-canvas')).toContainText('Syncs theme');

    // 7. Fold / Unfold branch
    await expect(page.getByTestId('fold-badge-n_archive')).toContainText('+3');
    await expect(page.getByTestId('mind-node-n_arch_1')).toHaveCount(0);
    await page.getByTestId('fold-badge-n_archive').click();
    await expect(page.getByTestId('mind-node-n_arch_1')).toBeVisible();
    await page.getByTestId('fold-badge-n_archive').click();
    await expect(page.getByTestId('mind-node-n_arch_1')).toHaveCount(0);

    // 8. Focus Mode
    await page.getByTestId('mind-node-b_canvas').click();
    await page.keyboard.press('Control+Shift+f');
    await expect(page.getByTestId('mind-node-n_plugins')).toHaveClass(/is-dimmed/);
    await expect(page.getByTestId('mind-node-n_organic')).not.toHaveClass(/is-dimmed/);
    await page.screenshot({ path: path.join(VISUAL_DIR, '05-focus-mode.png') });
    await page.keyboard.press('Control+Shift+f');

    // 9. Quick Entry modal creates 3-level nested subtree
    await page.getByTestId('mind-node-root_main').click();
    await page.keyboard.press('Control+Shift+e');
    await expect(page.getByTestId('quick-entry-modal')).toBeVisible();
    await page
      .getByTestId('quick-entry-textarea')
      .fill('Q4 Launch\n  Perf Audit\n    [ ] Zero jank');
    await page.screenshot({ path: path.join(VISUAL_DIR, '03-quick-entry.png') });
    await page.getByTestId('quick-entry-submit').click();
    await expect(page.getByTestId('mind-canvas')).toContainText('Q4 Launch');
    await expect(page.getByTestId('mind-canvas')).toContainText('Zero jank');

    // 10. Command Palette + Top-Down Layout + Paper Light Theme
    await page.keyboard.press('Control+k');
    await expect(page.getByTestId('command-palette')).toBeVisible();
    await page.screenshot({ path: path.join(VISUAL_DIR, '02-command-palette.png') });

    await page.getByTestId('command-palette-input').fill('Top-Down Tree');
    await page.getByTestId('command-palette-input').press('Enter');
    await page.screenshot({ path: path.join(VISUAL_DIR, '06-top-down-layout.png') });

    await page.keyboard.press('Control+k');
    await page.getByTestId('command-palette-input').fill('Theme: Paper');
    await page.getByTestId('command-palette-input').press('Enter');
    await expect(page.locator('.mf-app')).toHaveAttribute('data-mode', 'light');
    await page.screenshot({ path: path.join(VISUAL_DIR, '04-paper-light.png') });

    await page.keyboard.press('Control+k');
    await page.getByTestId('command-palette-input').fill('Horizontal Balanced');
    await page.getByTestId('command-palette-input').press('Enter');

    await page.keyboard.press('Control+k');
    await page.getByTestId('command-palette-input').fill('Theme: Obsidian');
    await page.getByTestId('command-palette-input').press('Enter');

    // 11. Search Bar & Outline Sidebar
    await page.keyboard.press('Control+f');
    await page.getByTestId('search-bar-input').fill('Design');
    await expect(page.getByTestId('search-match-count')).toContainText('1/');
    await page.getByTestId('search-bar-input').press('Enter');
    await expect(page.getByTestId('search-match-count')).toContainText('2/');
    await page.keyboard.press('Escape');

    await page.getByTestId('outline-filter-input').fill('Mermaid');
    await expect(page.getByTestId('outline-item-i_mermaid')).toBeVisible();
    await page.getByTestId('outline-item-i_mermaid').click();
    await expect(page.getByTestId('mind-node-i_mermaid')).toHaveAttribute(
      'data-selected',
      'true',
    );
    await page.getByTestId('outline-filter-input').fill('');

    // 12. Drag-and-drop reparenting on canvas
    const srcBox = await page.getByTestId('mind-node-n_themes').boundingBox();
    const dstBox = await page.getByTestId('mind-node-b_storage').boundingBox();
    expect(srcBox).toBeTruthy();
    expect(dstBox).toBeTruthy();
    await page.mouse.move(srcBox!.x + srcBox!.width / 2, srcBox!.y + srcBox!.height / 2);
    await page.mouse.down();
    await page.mouse.move(dstBox!.x + dstBox!.width / 2, dstBox!.y + dstBox!.height / 2, {
      steps: 10,
    });
    await page.mouse.up();
    // Verify n_themes now lives inside b_storage subtree in Outline
    const storageTreeText = await page.getByTestId('outline-item-b_storage').locator('..').innerText();
    expect(storageTreeText).toContain('6 curated themes');

    // 13. Export OPML, SVG, and Mermaid plugin exporter + Plugin Command + Toggle
    await page.getByTestId('file-menu-btn').click();
    const [opmlDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.getByTestId('export-opml-btn').click(),
    ]);
    expect(opmlDownload.suggestedFilename()).toMatch(/\.opml$/);

    await page.getByTestId('file-menu-btn').click();
    const [mmdDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.getByTestId('export-plugin-mermaid-mmd').click(),
    ]);
    expect(mmdDownload.suggestedFilename()).toMatch(/\.mmd$/);

    // Run Show Map Statistics plugin command
    await page.keyboard.press('Control+k');
    await page.getByTestId('command-palette-input').fill('Show Map Statistics');
    await page.getByTestId('command-palette-input').press('Enter');
    await expect(page.getByTestId('toast-item').last()).toContainText('nodes');

    // Toggle plugin off and back on
    await page.getByTestId('inspector-tab-document').click();
    await page.getByTestId('plugin-toggle-mermaid-and-stats').click();
    await expect(page.getByTestId('plugin-toggle-mermaid-and-stats')).toContainText('Disabled');
    await page.getByTestId('plugin-toggle-mermaid-and-stats').click();
    await expect(page.getByTestId('plugin-toggle-mermaid-and-stats')).toContainText('Enabled');

    // 14. Import Markdown file via File -> Import
    const tmpMdPath = path.join(VISUAL_DIR, 'sample-import.md');
    fs.writeFileSync(
      tmpMdPath,
      '# Imported Web Map\n- [ ] Imported Task A\n- Imported Note B\n  > Hello from imported note\n',
      'utf8',
    );
    await page.getByTestId('file-menu-btn').click();
    const [fileChooser] = await Promise.all([
      page.waitForEvent('filechooser'),
      page.getByTestId('menu-import-btn').click(),
    ]);
    await fileChooser.setFiles(tmpMdPath);
    await expect(page.getByTestId('mind-canvas')).toContainText('Imported Web Map');
    await expect(page.getByTestId('mind-canvas')).toContainText('Imported Task A');
    fs.unlinkSync(tmpMdPath);

    expect(errors).toEqual([]);
  });

  test('switches refined themes, typography, skins, densities, 4-state tasks, and opens updater modal', async ({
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
    await page.getByTestId('inspector-tab-document').click();

    // 1. Espresso Noir + New York Serif + Underline skin
    await page.getByTestId('theme-card-espresso').click();
    await page.getByTestId('font-preset-editorial').click();
    await page.getByTestId('map-skin-underline').click();
    await expect(page.locator('.mf-app')).toHaveAttribute('data-theme', 'espresso');
    await expect(page.locator('.mf-app')).toHaveAttribute('data-skin', 'underline');
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(VISUAL_DIR, '07-underline-espresso-serif.png') });

    // 2. Sage Studio + Tinted Pills + Compact spacing + Expressive motion + Pie progress + Square checkboxes
    await page.getByTestId('theme-card-sage').click();
    await page.getByTestId('map-skin-tinted-pills').click();
    await page.getByTestId('density-compact').click();
    await page.getByTestId('motion-mode-expressive').click();
    await page.getByTestId('toggle-sound').click();
    await page.getByTestId('checkbox-style-square').click();
    await page.getByTestId('progress-style-pie').click();
    await expect(page.locator('.mf-app')).toHaveAttribute('data-theme', 'sage');
    await expect(page.locator('.mf-app')).toHaveAttribute('data-skin', 'tinted-pills');
    await expect(page.locator('.mf-app')).toHaveAttribute('data-motion', 'expressive');
    await expect(page.getByTestId('task-progress-b_canvas')).toBeVisible();
    await page.waitForTimeout(320);
    await page.screenshot({ path: path.join(VISUAL_DIR, '08-sage-tinted-pills.png') });

    // 3. Blueprint Draft + Wireframe + SF Mono + Airy density + 4-State Workflow + Diamond Checkboxes + Pill Progress
    await page.getByTestId('theme-card-blueprint').click();
    await page.getByTestId('map-skin-wireframe').click();
    await page.getByTestId('font-preset-mono').click();
    await page.getByTestId('density-airy').click();
    await page.getByTestId('checkbox-style-diamond').click();
    await page.getByTestId('task-mode-workflow').click();
    await page.getByTestId('progress-style-pill').click();

    await expect(page.getByTestId('task-progress-b_canvas')).toContainText('2/3');

    // Cycle n_focus: todo -> in-progress -> done -> cancelled (cancelled excluded -> 2/2)
    const focusCb = page.getByTestId('task-checkbox-n_focus');
    await focusCb.click();
    await expect(focusCb).toHaveAttribute('data-task-status', 'in-progress');
    await focusCb.click();
    await expect(focusCb).toHaveAttribute('data-task-status', 'done');
    await expect(page.getByTestId('task-progress-b_canvas')).toContainText('3/3');
    await focusCb.click();
    await expect(focusCb).toHaveAttribute('data-task-status', 'cancelled');
    await expect(page.getByTestId('task-progress-b_canvas')).toContainText('2/2');

    await page.getByTestId('progress-style-bar').click();
    await expect(page.getByTestId('task-progress-b_canvas')).toBeVisible();
    await page.getByTestId('progress-style-pill').click();

    await page.waitForTimeout(320);
    await page.screenshot({ path: path.join(VISUAL_DIR, '09-blueprint-wireframe-mono.png') });

    // 4. Open Check for Updates modal via Command Palette
    await page.keyboard.press('Control+k');
    await page.getByTestId('command-palette-input').fill('Check for Updates');
    await page.getByTestId('command-palette-input').press('Enter');
    await expect(page.getByTestId('update-modal')).toBeVisible();
    await expect(page.getByTestId('update-modal')).toContainText('Check for Updates');
    await page.waitForTimeout(220);
    await page.screenshot({ path: path.join(VISUAL_DIR, '10-updater-modal.png') });
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('update-modal')).toHaveCount(0);

    expect(errors).toEqual([]);
  });

  test('supports seamless underline branches, drag-out from + handle, live reflow drag, and smooth fold/unfold', async ({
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
    await page.getByTestId('inspector-tab-document').click();

    // 1. Switch to Nordic Slate + Underline skin
    await page.getByTestId('theme-card-nordic').click();
    await page.getByTestId('map-skin-underline').click();
    await expect(page.locator('.mf-app')).toHaveAttribute('data-theme', 'nordic');
    await expect(page.locator('.mf-app')).toHaveAttribute('data-skin', 'underline');
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(VISUAL_DIR, '11-mindnode-slate-underline.png') });

    // 2. Drag out from root's + handle to place a new branch freely
    await page.getByTestId('mind-node-root_main').hover();
    await page.waitForTimeout(180);
    const quickAddRight = page.getByTestId('quick-add-root_main');
    await expect(quickAddRight).toBeVisible();
    const qaBox = await quickAddRight.boundingBox();
    expect(qaBox).toBeTruthy();

    const startX = qaBox!.x + qaBox!.width / 2;
    const startY = qaBox!.y + qaBox!.height / 2;
    await page.mouse.move(startX, startY);
    await page.mouse.down();
    await page.mouse.move(startX + 150, startY + 90, { steps: 10 });
    await expect(page.getByTestId('branch-drag-preview')).toBeVisible();
    await page.screenshot({ path: path.join(VISUAL_DIR, '12-drag-out-branch-preview.png') });
    await page.mouse.up();

    const editor = page.locator('[data-testid^="node-editor-"]');
    await expect(editor).toBeVisible();
    await editor.fill('Dragged Branch');
    await editor.press('Enter');
    await expect(page.getByTestId('mind-canvas')).toContainText('Dragged Branch');

    // 3. Drag n_themes over b_storage and verify live reflow placeholder before drop
    const srcBox = await page.getByTestId('mind-node-n_themes').boundingBox();
    const dstBox = await page.getByTestId('mind-node-b_storage').boundingBox();
    expect(srcBox).toBeTruthy();
    expect(dstBox).toBeTruthy();
    await page.mouse.move(srcBox!.x + srcBox!.width / 2, srcBox!.y + srcBox!.height / 2);
    await page.mouse.down();
    await page.mouse.move(dstBox!.x + dstBox!.width / 2, dstBox!.y + dstBox!.height / 2, {
      steps: 10,
    });
    await expect(page.getByTestId('drag-reflow-placeholder')).toBeVisible();
    await page.mouse.up();

    const storageTree = await page.getByTestId('outline-item-b_storage').locator('..').innerText();
    expect(storageTree).toContain('6 curated themes');

    // 4. Smooth fold and unfold
    await expect(page.getByTestId('mind-node-n_arch_1')).toHaveCount(0);
    await page.getByTestId('fold-badge-n_archive').click();
    await expect(page.getByTestId('mind-node-n_arch_1')).toBeVisible();
    await page.getByTestId('mind-node-n_archive').hover();
    await page.waitForTimeout(180);
    await page.getByTestId('fold-badge-n_archive').click();
    await expect(page.getByTestId('mind-node-n_arch_1')).toHaveCount(0);

    expect(errors).toEqual([]);
  });

  test('supports zero-friction live editing, type-to-edit, floating toolbar, Smart Layout, and cosmic black/red themes', async ({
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
    await expect(page.locator('.mf-app')).toHaveAttribute('data-theme', 'monochrome');
    await expect(page.getByTestId('mind-canvas')).toHaveClass(/has-cosmos/);
    await page.getByTestId('inspector-tab-document').click();
    await expect(page.getByTestId('smart-layout-toggle')).toContainText('On');

    // 1. Capture default Monochrome Red + Cosmos Starfield + Whimsical floating toolbar
    await page.getByTestId('mind-node-b_canvas').click();
    await expect(page.getByTestId('node-floating-toolbar')).toBeVisible();
    await page.waitForTimeout(220);
    await page.screenshot({ path: path.join(VISUAL_DIR, '13-monochrome-cosmos-default.png') });

    // 2. Zero-friction rename: clicking empty canvas commits edit WITHOUT pressing Enter, and Undo reverts in 1 step
    await page.getByTestId('mind-node-n_organic').dblclick();
    const organicEditor = page.getByTestId('node-editor-n_organic');
    await expect(organicEditor).toBeVisible();
    await organicEditor.fill('Seamless Curves');
    // Live-synced in Outline before leaving edit mode
    await expect(page.getByTestId('outline-item-n_organic')).toContainText('Seamless Curves');
    // Click empty canvas background instead of pressing Enter
    await page.getByTestId('mind-canvas').click({ position: { x: 24, y: 24 } });
    await expect(organicEditor).toHaveCount(0);
    await expect(page.getByTestId('mind-node-n_organic')).toContainText('Seamless Curves');
    // Single Undo reverts the entire rename cleanly
    await page.keyboard.press('Control+z');
    await expect(page.getByTestId('mind-node-n_organic')).toContainText('Tapered organic bezier branches');

    // 3. Whimsical type-to-edit on selected node + Tab while editing immediately creates & edits child
    await page.getByTestId('mind-node-n_shortcuts').click();
    await expect(page.getByTestId('mind-node-n_shortcuts')).toHaveAttribute('data-selected', 'true');
    await page.keyboard.type('Fast Flow');
    const shortcutsEditor = page.getByTestId('node-editor-n_shortcuts');
    await expect(shortcutsEditor).toBeVisible();
    await expect(shortcutsEditor).toHaveValue('Fast Flow');
    await expect(page.getByTestId('outline-item-n_shortcuts')).toContainText('Fast Flow');
    await shortcutsEditor.press('Tab');
    const nestedChildEditor = page.locator('[data-testid^="node-editor-"]');
    await expect(nestedChildEditor).toBeVisible();
    await expect(page.getByTestId('mind-node-n_shortcuts')).toContainText('Fast Flow');
    await nestedChildEditor.fill('Instant Branch');
    await page.getByTestId('mind-canvas').click({ position: { x: 24, y: 24 } });
    await expect(page.getByTestId('mind-canvas')).toContainText('Instant Branch');

    // 4. Floating contextual toolbar: branch color swatch, task toggle, and add child
    await page.getByTestId('mind-node-n_json').click();
    await expect(page.getByTestId('node-floating-toolbar')).toBeVisible();
    await page.getByTestId('quick-toolbar-color').click();
    await expect(page.getByTestId('quick-toolbar-swatches')).toBeVisible();
    await page.getByTestId('quick-toolbar-swatch-ef4444').click();
    await expect(page.getByTestId('quick-toolbar-swatches')).toHaveCount(0);

    await expect(page.getByTestId('task-checkbox-n_json')).toBeVisible();
    await page.getByTestId('quick-toolbar-task').click();
    await expect(page.getByTestId('task-checkbox-n_json')).toHaveCount(0);
    await page.getByTestId('quick-toolbar-task').click();
    await expect(page.getByTestId('task-checkbox-n_json')).toBeVisible();

    await page.getByTestId('quick-toolbar-add-child').click();
    const toolbarChildEditor = page.locator('[data-testid^="node-editor-"]');
    await expect(toolbarChildEditor).toBeVisible();
    await toolbarChildEditor.fill('From Floating Bar');
    await toolbarChildEditor.press('Enter');
    await expect(page.getByTestId('mind-canvas')).toContainText('From Floating Bar');

    // 5. Explore sister cosmic black & red themes: Red Giant (eclipse) + Deep Orbit (supernova)
    await page.getByTestId('inspector-tab-document').click();
    await page.getByTestId('theme-card-eclipse').click();
    await page.getByTestId('map-skin-underline').click();
    await expect(page.locator('.mf-app')).toHaveAttribute('data-theme', 'eclipse');
    await page.getByTestId('mind-node-root_main').click();
    await page.waitForTimeout(240);
    await page.screenshot({ path: path.join(VISUAL_DIR, '14-red-giant-eclipse-cosmos.png') });

    await page.getByTestId('theme-card-supernova').click();
    await page.getByTestId('map-skin-cards').click();
    await expect(page.locator('.mf-app')).toHaveAttribute('data-theme', 'supernova');
    await page.waitForTimeout(240);
    await page.screenshot({ path: path.join(VISUAL_DIR, '15-deep-orbit-supernova.png') });

    expect(errors).toEqual([]);
  });

  test('supports MindNode underline skin, live width resizing, parent-task inheritance, and rapid tree navigation', async ({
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

    // 1. Switch to Underline skin on Monochrome Red + Cosmos and capture clean MindNode-grade underline view
    await page.getByTestId('inspector-tab-document').click();
    await page.getByTestId('map-skin-underline').click();
    await page.getByTestId('mind-node-n_organic').click();
    await expect(page.getByTestId('width-resize-handle-n_organic')).toBeVisible();
    await page.waitForTimeout(200);
    await page.screenshot({ path: path.join(VISUAL_DIR, '16-monochrome-underline-cosmos.png') });

    // Also capture Nordic Slate + Underline with selected width handle (MindNode comparison)
    await page.getByTestId('theme-card-nordic').click();
    await page.getByTestId('canvas-bg-clean').click();
    await page.waitForTimeout(200);
    await page.screenshot({ path: path.join(VISUAL_DIR, '17-nordic-mindnode-underline.png') });

    // 2. Drag MindNode corner width handle to resize width live, then test Inspector width & alignment
    const beforeBox = await page.getByTestId('mind-node-n_organic').boundingBox();
    const handleBox = await page.getByTestId('width-resize-handle-n_organic').boundingBox();
    expect(beforeBox).toBeTruthy();
    expect(handleBox).toBeTruthy();

    await page.mouse.move(handleBox!.x + handleBox!.width / 2, handleBox!.y + handleBox!.height / 2);
    await page.mouse.down();
    await page.mouse.move(handleBox!.x + handleBox!.width / 2 + 80, handleBox!.y + handleBox!.height / 2, {
      steps: 6,
    });
    await page.mouse.up();

    const afterBox = await page.getByTestId('mind-node-n_organic').boundingBox();
    expect(afterBox!.width).toBeGreaterThan(beforeBox!.width + 20);

    await page.getByTestId('inspector-tab-selection').click();
    await expect(page.getByTestId('inspector-node-width')).not.toHaveValue('');
    await page.getByTestId('inspector-align-left').click();
    await expect(page.getByTestId('mind-node-n_organic').locator('.mf-node-title')).toHaveCSS(
      'text-align',
      'left',
    );
    await page.getByTestId('inspector-node-width-auto').click();
    await expect(page.getByTestId('inspector-node-width')).toHaveValue('');

    // 3. Task inheritance from parent + rapid-fire Cmd/Ctrl+Enter sibling creation while editing
    await page.getByTestId('mind-node-n_json').click();
    await expect(page.getByTestId('task-checkbox-n_json')).toBeVisible();
    await page.keyboard.press('Tab');

    const firstTaskEditor = page.locator('[data-testid^="node-editor-"]');
    await expect(firstTaskEditor).toBeVisible();
    const firstChildTestId = await firstTaskEditor.getAttribute('data-testid');
    const firstChildId = firstChildTestId!.replace('node-editor-', '');
    await expect(page.getByTestId(`task-checkbox-${firstChildId}`)).toBeVisible();
    await firstTaskEditor.fill('Auto Task One');

    // Ctrl+Enter while editing commits Auto Task One and immediately spawns & edits sibling Auto Task Two (also inheriting task!)
    await firstTaskEditor.press('Control+Enter');
    const secondTaskEditor = page.locator('[data-testid^="node-editor-"]');
    await expect(secondTaskEditor).toBeVisible();
    const secondChildTestId = await secondTaskEditor.getAttribute('data-testid');
    const secondChildId = secondChildTestId!.replace('node-editor-', '');
    expect(secondChildId).not.toBe(firstChildId);
    await expect(page.getByTestId(`task-checkbox-${secondChildId}`)).toBeVisible();
    await secondTaskEditor.fill('Auto Task Two');
    await secondTaskEditor.press('Enter');

    await expect(page.getByTestId(`mind-node-${firstChildId}`)).toContainText('Auto Task One');
    await expect(page.getByTestId(`mind-node-${secondChildId}`)).toContainText('Auto Task Two');

    // Parent task node with subtasks shows ONE clickable progress ring — never duplicate circles
    await expect(page.getByTestId('task-checkbox-n_json')).toHaveCount(0);
    await expect(page.getByTestId('task-progress-n_json')).toBeVisible();
    await expect(page.getByTestId('task-progress-n_json')).toHaveAttribute(
      'aria-label',
      '0 of 2 subtasks completed',
    );
    await page.getByTestId('task-progress-n_json').click();
    await expect(page.getByTestId('task-progress-n_json')).toHaveAttribute(
      'aria-label',
      '2 of 2 subtasks completed',
    );
    await expect(page.getByTestId(`task-checkbox-${firstChildId}`)).toHaveAttribute(
      'data-task-status',
      'done',
    );
    await expect(page.getByTestId(`task-checkbox-${secondChildId}`)).toHaveAttribute(
      'data-task-status',
      'done',
    );
    await page.waitForTimeout(180);
    await page.screenshot({ path: path.join(VISUAL_DIR, '18-single-task-progress-ring.png') });
    await page.getByTestId('task-progress-n_json').click();
    await expect(page.getByTestId('task-progress-n_json')).toHaveAttribute(
      'aria-label',
      '0 of 2 subtasks completed',
    );

    // 4. Alt+ArrowUp reorders sibling cleanly, and ArrowRight auto-unfolds folded branch
    await page.keyboard.press('Alt+ArrowUp');
    const outlineItems = await page.getByTestId('outline-sidebar').innerText();
    expect(outlineItems.indexOf('Auto Task Two')).toBeLessThan(
      outlineItems.indexOf('Auto Task One'),
    );

    await page.getByTestId('mind-node-n_archive').click();
    await expect(page.getByTestId('mind-node-n_arch_1')).toHaveCount(0);
    await page.keyboard.press('ArrowRight');
    await expect(page.getByTestId('mind-node-n_arch_1')).toBeVisible();

    // 5. Editing a short task node in tinted-pills skin keeps checkbox & editor strictly inside node bounds
    await page.getByTestId('inspector-tab-document').click();
    await page.getByTestId('theme-card-monochrome').click();
    await page.getByTestId('map-skin-tinted-pills').click();
    await page.getByTestId('canvas-bg-cosmos').click();
    await page.getByTestId(`outline-item-${firstChildId}`).click();
    await page.keyboard.press('Control+0');
    await page.waitForTimeout(300);
    await page.getByTestId(`mind-node-${firstChildId}`).dblclick();
    const shortEditor = page.getByTestId(`node-editor-${firstChildId}`);
    await expect(shortEditor).toBeVisible();
    await shortEditor.fill('Fine');
    await page.waitForTimeout(160);

    const pillBox = await page.getByTestId(`mind-node-${firstChildId}`).boundingBox();
    const cbBox = await page.getByTestId(`task-checkbox-${firstChildId}`).boundingBox();
    const edBox = await shortEditor.boundingBox();
    expect(pillBox).toBeTruthy();
    expect(cbBox).toBeTruthy();
    expect(edBox).toBeTruthy();
    expect(cbBox!.x).toBeGreaterThanOrEqual(pillBox!.x);
    expect(cbBox!.x + cbBox!.width).toBeLessThanOrEqual(pillBox!.x + pillBox!.width);
    expect(edBox!.x).toBeGreaterThanOrEqual(cbBox!.x + cbBox!.width - 1);
    expect(edBox!.x + edBox!.width).toBeLessThanOrEqual(pillBox!.x + pillBox!.width + 1);

    await page.screenshot({ path: path.join(VISUAL_DIR, '19-editing-short-task-pill.png') });
    await shortEditor.press('Enter');

    expect(errors).toEqual([]);
  });

  test('supports multi-node batch styling, new curated fonts, Starlight B&W cosmic theme, and draft autosave recovery', async ({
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

    // 1. Switch to Starlight B&W spacey monochrome theme & test new curated fonts
    await page.getByTestId('inspector-tab-document').click();
    await page.getByTestId('theme-card-starlight').click();
    await expect(page.locator('.mf-app')).toHaveAttribute('data-theme', 'starlight');
    await page.getByTestId('font-preset-geometric').click();
    await page.getByTestId('font-preset-didot-pair').click();
    await page.getByTestId('font-preset-geometric').click();

    // 2. Shift-select 3 nodes and batch-apply styles from both floating toolbar and Inspector
    await page.getByTestId('mind-node-n_organic').click();
    await page.getByTestId('mind-node-n_shortcuts').click({ modifiers: ['Shift'] });
    await page.getByTestId('mind-node-n_focus').click({ modifiers: ['Shift'] });

    await expect(page.getByTestId('inspector-tab-selection')).toContainText('3 Nodes');
    await expect(page.getByTestId('quick-toolbar-multi-count')).toContainText('3 selected');

    // Batch set Pill shape via floating toolbar
    await page.getByTestId('quick-toolbar-shape').click();
    await page.getByTestId('quick-toolbar-shape-pill').click();
    for (const id of ['n_organic', 'n_shortcuts', 'n_focus']) {
      await expect(page.getByTestId(`mind-node-${id}`)).toHaveClass(/shape-pill/);
    }

    // Open Multi-Selection Inspector and batch-apply Font, Weight, Branch Color, and Node Fill
    await page.getByTestId('inspector-tab-selection').click();
    await expect(page.getByTestId('multi-selection-banner')).toContainText('3 nodes selected');
    await page.getByTestId('inspector-node-font').selectOption('typewriter');
    await page.getByTestId('inspector-font-weight-bold').click();
    await page.getByTestId('inspector-branch-color-f8fafc').click();
    await page.getByTestId('inspector-fill-color-1c1f26').click();

    for (const id of ['n_organic', 'n_shortcuts', 'n_focus']) {
      const loc = page.getByTestId(`mind-node-${id}`);
      await expect(loc).toHaveCSS('font-weight', '650');
      await expect(loc).toHaveCSS('background-color', 'rgb(28, 31, 38)');
    }

    await page.waitForTimeout(220);
    await page.screenshot({ path: path.join(VISUAL_DIR, '20-starlight-bw-multiselect-styling.png') });

    // Single Cmd/Ctrl+Z undoes the entire batch fill across all 3 selected nodes at once
    await page.keyboard.press('Control+z');
    for (const id of ['n_organic', 'n_shortcuts', 'n_focus']) {
      await expect(page.getByTestId(`mind-node-${id}`)).not.toHaveCSS(
        'background-color',
        'rgb(28, 31, 38)',
      );
    }

    // 2b. Adding a child under a styled parent automatically inherits the parent's visual styles
    await page.getByTestId('mind-node-n_organic').click();
    await page.keyboard.press('Tab');
    const inheritedEditor = page.locator('[data-testid^="node-editor-"]');
    await expect(inheritedEditor).toBeVisible();
    const inheritedId = (await inheritedEditor.getAttribute('data-testid'))!.replace(
      'node-editor-',
      '',
    );
    await inheritedEditor.fill('Inherited Style Child');
    await inheritedEditor.press('Enter');
    const inheritedNode = page.getByTestId(`mind-node-${inheritedId}`);
    await expect(inheritedNode).toHaveClass(/shape-pill/);
    await expect(inheritedNode).toHaveCSS('font-weight', '650');
    await expect(inheritedNode).toHaveCSS('font-family', /American Typewriter|Courier/i);

    // Clicking "Apply to children" cascades subsequent parent style edits to existing children
    await page.getByTestId('mind-node-n_organic').click();
    await page.getByTestId('inspector-shape-diamond').click();
    await page.getByTestId('inspector-apply-style-to-children').click();
    await expect(inheritedNode).toHaveClass(/shape-diamond/);

    // 3. Make an unsaved edit, let temp autosave flush, reload page, and verify automatic recovery
    await page.getByTestId('mind-node-n_organic').dblclick();
    const editor = page.getByTestId('node-editor-n_organic');
    await expect(editor).toBeVisible();
    await editor.fill('Autosaved Before Reload');
    await editor.press('Enter');
    await expect(page.getByTestId('mind-node-n_organic')).toContainText('Autosaved Before Reload');

    // Wait past the 650ms autosave debounce
    await page.waitForTimeout(900);
    await page.reload();

    await expect(page.getByTestId('mind-canvas')).toBeVisible();
    await expect(page.getByTestId('mind-node-n_organic')).toContainText('Autosaved Before Reload');
    await expect(page.getByTestId('toast-item').last()).toContainText('Recovered unsaved draft');

    expect(errors).toEqual([]);
  });
});
