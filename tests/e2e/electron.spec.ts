import { _electron as electron, expect, test } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

test.describe('MindFlow Electron Desktop E2E', () => {
  test('boots Electron app, transpiles & executes .ts runtime plugin from disk, and roundtrips .mindflow.json via IPC', async () => {
    const tmpBase = fs.mkdtempSync(path.join(os.tmpdir(), 'mindflow-electron-e2e-'));
    const userDataDir = path.join(tmpBase, 'userData');
    const pluginsDir = path.join(tmpBase, 'plugins');
    const saveDir = path.join(tmpBase, 'docs');
    fs.mkdirSync(userDataDir, { recursive: true });
    fs.mkdirSync(pluginsDir, { recursive: true });
    fs.mkdirSync(saveDir, { recursive: true });

    // Real TypeScript runtime plugin dropped into MINDFLOW_PLUGINS_DIR
    const tsPluginSource = `
interface PluginSetupAPI {
  registerCommand: (cmd: { id: string; title: string; category?: string; run: (ctx: any) => void }) => void;
  registerNodeDecorator: (dec: { id: string; renderBadge: (node: any) => any }) => void;
}

const e2eDiskPlugin = {
  id: 'e2e-disk-ts-plugin',
  name: 'E2E Disk TS Plugin',
  version: '1.0.0',
  description: 'Runtime TypeScript plugin loaded from disk',
  setup(api: PluginSetupAPI) {
    api.registerCommand({
      id: 'e2e-custom-command',
      title: 'E2E Custom Command',
      category: 'Plugins',
      run(ctx) {
        const doc = ctx.getDocument();
        const target = ctx.getSelectedNodeIds()[0] ?? doc.roots[0];
        ctx.addChild(target, {
          title: 'Created by Disk Plugin',
          metadata: { diskPluginStamp: true },
        });
        ctx.notify('Disk plugin executed!', 'success');
      },
    });

    api.registerNodeDecorator({
      id: 'disk-stamp-badge',
      renderBadge(node) {
        if (!node.metadata?.diskPluginStamp) return null;
        return {
          text: 'DISK-TS',
          color: '#34D399',
          background: 'rgba(52, 211, 153, 0.16)',
        };
      },
    });
  },
};

export default e2eDiskPlugin;
`;
    fs.writeFileSync(path.join(pluginsDir, 'custom-e2e-plugin.ts'), tsPluginSource, 'utf8');

    const electronApp = await electron.launch({
      args: [
        path.resolve(process.cwd(), 'dist-electron/main.js'),
        '--no-sandbox',
        '--disable-gpu',
        '--disable-dev-shm-usage',
      ],
      env: {
        ...process.env,
        MINDFLOW_USER_DATA_DIR: userDataDir,
        MINDFLOW_PLUGINS_DIR: pluginsDir,
      },
    });

    try {
      const win = await electronApp.firstWindow();
      const pageErrors: string[] = [];
      win.on('pageerror', (err) => pageErrors.push(err.message));

      await expect(win.getByTestId('mind-canvas')).toBeVisible();
      await expect(win.getByTestId('mind-node-root_main')).toBeVisible();

      // Verify Electron preload bridge is active
      const isDesktop = await win.evaluate(() => Boolean(window.mindflowDesktop?.isDesktop));
      expect(isDesktop).toBe(true);

      // Verify disk TS plugin transpiled and loaded automatically
      await win.getByTestId('toggle-inspector-btn').click();
      await win.getByTestId('inspector-tab-document').click();
      await win.getByTestId('insp-disclosure-plugins').click();
      await expect(win.getByTestId('plugin-row-e2e-disk-ts-plugin')).toBeVisible();
      await expect(win.getByTestId('plugin-toggle-e2e-disk-ts-plugin')).toContainText('Enabled');

      // Run E2E Custom Command from Command Palette
      await win.getByTestId('mind-node-root_main').click();
      await win.keyboard.press('Control+k');
      await expect(win.getByTestId('command-palette')).toBeVisible();
      await win.getByTestId('command-palette-input').fill('E2E Custom Command');
      const targetCmdItem = win.getByTestId(
        'palette-item-cmd-plugin-e2e-disk-ts-plugin-e2e-custom-command',
      );
      await expect(targetCmdItem).toBeVisible();
      await win.getByTestId('command-palette-input').press('Enter');

      // Assert node and DISK-TS badge appear on canvas
      await expect(win.getByTestId('mind-canvas')).toContainText('Created by Disk Plugin');
      await expect(win.getByTestId('mind-canvas')).toContainText('DISK-TS');

      // Persist .mindflow.json via real Electron IPC writeFile, reset map, and reload via OS open-file IPC
      const targetFile = path.join(saveDir, 'e2e-persisted.mindflow.json');
      const liveSaved = await win.evaluate(async (fp) => {
        const canvasText = document.querySelector('[data-testid="mind-canvas"]')?.textContent ?? '';
        const payload = JSON.stringify({
          version: 1,
          id: 'doc_e2e_persisted',
          title: 'Persisted Electron Map',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          themeId: 'obsidian',
          defaultLayout: 'horizontal-balanced',
          branchStyle: 'organic',
          canvasBackground: 'clean',
          roots: ['r1'],
          nodes: {
            r1: {
              id: 'r1',
              parentId: null,
              children: ['c1'],
              title: 'Persisted Electron Map',
              tagIds: [],
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            },
            c1: {
              id: 'c1',
              parentId: 'r1',
              side: 'right',
              children: [],
              title: canvasText.includes('Created by Disk Plugin')
                ? 'Created by Disk Plugin'
                : 'Missing',
              metadata: { diskPluginStamp: true },
              tagIds: [],
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            },
          },
          connections: {},
          tags: {},
        });
        await window.mindflowDesktop!.writeFile(fp, payload);
        return window.mindflowDesktop!.readFile(fp);
      }, targetFile);

      expect(fs.existsSync(targetFile)).toBe(true);
      expect(liveSaved).toContain('Created by Disk Plugin');

      // Trigger real main->renderer file:opened-from-os IPC to reload saved file into Electron
      await electronApp.evaluate(
        ({ BrowserWindow }, payload) => {
          const w = BrowserWindow.getAllWindows()[0];
          w?.webContents.send('file:opened-from-os', payload);
        },
        { filePath: targetFile, content: liveSaved },
      );

      await expect(win.getByTestId('document-title-input')).toHaveValue('Persisted Electron Map');
      await expect(win.getByTestId('mind-canvas')).toContainText('Created by Disk Plugin');
      await expect(win.getByTestId('mind-canvas')).toContainText('DISK-TS');
      expect(pageErrors).toEqual([]);
    } finally {
      await electronApp.close();
      fs.rmSync(tmpBase, { recursive: true, force: true });
    }
  });

  test('checks for updates against a git remote and applies update end-to-end', async () => {
    const tmpBase = fs.mkdtempSync(path.join(os.tmpdir(), 'mindflow-electron-updater-'));
    const userDataDir = path.join(tmpBase, 'userData');
    const pluginsDir = path.join(tmpBase, 'plugins');
    const bareRemote = path.join(tmpBase, 'origin.git');
    const authorRepo = path.join(tmpBase, 'author');
    const localRepo = path.join(tmpBase, 'local');
    fs.mkdirSync(userDataDir, { recursive: true });
    fs.mkdirSync(pluginsDir, { recursive: true });

    const runGit = (args: string[], cwd: string) =>
      execFileSync('git', args, { cwd, stdio: 'pipe' }).toString('utf8').trim();

    runGit(['init', '--bare', '-b', 'main', bareRemote], tmpBase);
    runGit(['clone', bareRemote, authorRepo], tmpBase);
    runGit(['checkout', '-B', 'main'], authorRepo);
    runGit(['config', 'user.name', 'Test Author'], authorRepo);
    runGit(['config', 'user.email', 'author@example.com'], authorRepo);
    fs.writeFileSync(
      path.join(authorRepo, 'package.json'),
      JSON.stringify({ name: 'mindflow', version: '1.0.0' }, null, 2),
      'utf8',
    );
    runGit(['add', 'package.json'], authorRepo);
    runGit(['commit', '-m', 'chore: initial commit'], authorRepo);
    runGit(['push', '-u', 'origin', 'main'], authorRepo);

    // Local clone stays at commit 1
    runGit(['clone', '-b', 'main', bareRemote, localRepo], tmpBase);
    runGit(['config', 'user.name', 'Local User'], localRepo);
    runGit(['config', 'user.email', 'local@example.com'], localRepo);

    // Push commit 2 from author clone so localRepo is 1 commit behind
    fs.writeFileSync(path.join(authorRepo, 'NOTES.md'), 'Release notes\n', 'utf8');
    runGit(['add', 'NOTES.md'], authorRepo);
    runGit(['commit', '-m', 'feat: test incoming update'], authorRepo);
    runGit(['push', 'origin', 'main'], authorRepo);
    const remoteHead = runGit(['rev-parse', 'HEAD'], authorRepo);

    const electronApp = await electron.launch({
      args: [
        path.resolve(process.cwd(), 'dist-electron/main.js'),
        '--no-sandbox',
        '--disable-gpu',
        '--disable-dev-shm-usage',
      ],
      env: {
        ...process.env,
        MINDFLOW_USER_DATA_DIR: userDataDir,
        MINDFLOW_PLUGINS_DIR: pluginsDir,
        MINDFLOW_REPO_DIR: localRepo,
        MINDFLOW_SKIP_MAC_PACKAGE: '1',
        MINDFLOW_SKIP_BUILD: '1',
      },
    });

    try {
      const win = await electronApp.firstWindow();
      const pageErrors: string[] = [];
      win.on('pageerror', (err) => pageErrors.push(err.message));

      await expect(win.getByTestId('mind-canvas')).toBeVisible();
      await expect(win.getByTestId('titlebar-update-btn')).toContainText('Update (1)');

      // Make an unsaved edit before updating to verify zero data loss across update & restart
      await win.getByTestId('mind-node-n_organic').dblclick();
      const editor = win.getByTestId('node-editor-n_organic');
      await expect(editor).toBeVisible();
      await editor.fill('Unsaved Milestone Before Update');
      await editor.press('Enter');
      await expect(win.getByTestId('mind-node-n_organic')).toContainText(
        'Unsaved Milestone Before Update',
      );

      // Open Check for Updates via Command Palette
      await win.keyboard.press('Control+k');
      await expect(win.getByTestId('command-palette')).toBeVisible();
      await win.getByTestId('command-palette-input').fill('Check for Updates');
      await expect(win.getByTestId('palette-item-cmd-check-updates')).toBeVisible();
      await win.getByTestId('command-palette-input').press('Enter');

      const modal = win.getByTestId('update-modal');
      await expect(modal).toBeVisible();
      await expect(modal).toContainText('1 update available');
      await expect(modal.getByTestId('updater-changelog')).toContainText('feat: test incoming update');
      await expect(modal.getByTestId('updater-autosave-notice')).toContainText(
        'automatically backed up',
      );

      // Apply update and verify local git clone fast-forwards cleanly AND pre-update snapshot exists on disk
      await win.getByTestId('updater-apply-btn').click();
      await expect(win.getByTestId('updater-apply-result')).toContainText('Updated to');
      await expect(win.getByTestId('updater-relaunch-btn')).toBeVisible();

      const recoveryPath = path.join(userDataDir, 'recovery-session.json');
      expect(fs.existsSync(recoveryPath)).toBe(true);
      const recoveryRaw = JSON.parse(fs.readFileSync(recoveryPath, 'utf8'));
      expect(recoveryRaw.reason).toBe('pre-update');
      expect(recoveryRaw.isDirty).toBe(true);
      expect(recoveryRaw.documentJson).toContain('Unsaved Milestone Before Update');

      expect(runGit(['rev-parse', 'HEAD'], localRepo)).toBe(remoteHead);
      expect(runGit(['rev-parse', 'origin/main'], localRepo)).toBe(remoteHead);
      expect(pageErrors).toEqual([]);
    } finally {
      await electronApp.close();
    }

    // Relaunch a fresh Electron process with the same userDataDir and confirm unsaved edits restore automatically
    const relaunchedApp = await electron.launch({
      args: [
        path.resolve(process.cwd(), 'dist-electron/main.js'),
        '--no-sandbox',
        '--disable-gpu',
        '--disable-dev-shm-usage',
      ],
      env: {
        ...process.env,
        MINDFLOW_USER_DATA_DIR: userDataDir,
        MINDFLOW_PLUGINS_DIR: pluginsDir,
        MINDFLOW_REPO_DIR: localRepo,
        MINDFLOW_SKIP_MAC_PACKAGE: '1',
        MINDFLOW_SKIP_BUILD: '1',
      },
    });

    try {
      const win2 = await relaunchedApp.firstWindow();
      const pageErrors2: string[] = [];
      win2.on('pageerror', (err) => pageErrors2.push(err.message));

      await expect(win2.getByTestId('mind-canvas')).toBeVisible();
      await expect(win2.getByTestId('mind-node-n_organic')).toContainText(
        'Unsaved Milestone Before Update',
      );
      await expect(win2.getByTestId('toast-item').last()).toContainText(
        'Restored unsaved changes',
      );
      expect(pageErrors2).toEqual([]);
    } finally {
      await relaunchedApp.close();
      fs.rmSync(tmpBase, { recursive: true, force: true });
    }
  });
});
