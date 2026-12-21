import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  applyUpdate,
  checkForUpdates,
  setRepoDir,
  UpdateProgressEvent,
} from '../../electron/updater';

function runGit(args: string[], cwd: string): string {
  return execFileSync('git', args, { cwd, stdio: 'pipe' }).toString('utf8').trim();
}

describe('electron/updater', () => {
  it('checks incoming commits, blocks dirty trees, and fast-forwards clean clones against origin/main', async () => {
    const tmpBase = fs.mkdtempSync(path.join(os.tmpdir(), 'mindflow-updater-unit-'));
    const bareRemote = path.join(tmpBase, 'origin.git');
    const authorRepo = path.join(tmpBase, 'author');
    const localRepo = path.join(tmpBase, 'local');
    const userDataDir = path.join(tmpBase, 'userData');
    fs.mkdirSync(userDataDir, { recursive: true });

    const prevSkipBuild = process.env.MINDFLOW_SKIP_BUILD;
    const prevRepoEnv = process.env.MINDFLOW_REPO_DIR;
    delete process.env.MINDFLOW_REPO_DIR;

    try {
      runGit(['init', '--bare', '-b', 'main', bareRemote], tmpBase);

      runGit(['clone', bareRemote, authorRepo], tmpBase);
      runGit(['checkout', '-B', 'main'], authorRepo);
      runGit(['config', 'user.name', 'Test Author'], authorRepo);
      runGit(['config', 'user.email', 'author@example.com'], authorRepo);
      fs.writeFileSync(
        path.join(authorRepo, 'package.json'),
        JSON.stringify({ name: 'mindflow-test', version: '1.0.0' }, null, 2),
        'utf8',
      );
      runGit(['add', 'package.json'], authorRepo);
      runGit(['commit', '-m', 'chore: initial commit'], authorRepo);
      runGit(['push', '-u', 'origin', 'main'], authorRepo);

      runGit(['clone', '-b', 'main', bareRemote, localRepo], tmpBase);
      runGit(['config', 'user.name', 'Local User'], localRepo);
      runGit(['config', 'user.email', 'local@example.com'], localRepo);

      const linkRes = setRepoDir(userDataDir, localRepo);
      expect(linkRes.ok).toBe(true);
      expect(linkRes.repoDir).toBe(path.resolve(localRepo));

      // Up-to-date initially
      const initialCheck = await checkForUpdates(userDataDir);
      expect(initialCheck.ok).toBe(true);
      expect(initialCheck.behindCount).toBe(0);
      expect(initialCheck.dirty).toBe(false);

      // Push commit 2 from author clone
      fs.writeFileSync(path.join(authorRepo, 'CHANGELOG.md'), 'Added cool feature\n', 'utf8');
      runGit(['add', 'CHANGELOG.md'], authorRepo);
      runGit(['commit', '-m', 'feat: second commit'], authorRepo);
      runGit(['push', 'origin', 'main'], authorRepo);
      const expectedRemoteHead = runGit(['rev-parse', 'HEAD'], authorRepo);

      // Check detects 1 behind commit
      const updateCheck = await checkForUpdates(userDataDir);
      expect(updateCheck.ok).toBe(true);
      expect(updateCheck.behindCount).toBe(1);
      expect(updateCheck.dirty).toBe(false);
      expect(updateCheck.commits).toHaveLength(1);
      expect(updateCheck.commits[0].subject).toBe('feat: second commit');

      // Dirty local tree blocks apply cleanly without pulling
      fs.writeFileSync(path.join(localRepo, 'scratch.txt'), 'uncommitted change\n', 'utf8');
      const dirtyCheck = await checkForUpdates(userDataDir);
      expect(dirtyCheck.dirty).toBe(true);

      const eventsWhileDirty: UpdateProgressEvent[] = [];
      const blockedApply = await applyUpdate(
        userDataDir,
        (e) => eventsWhileDirty.push(e),
        { skipMacPackage: true },
      );
      expect(blockedApply.ok).toBe(false);
      expect(blockedApply.updated).toBe(false);
      expect(blockedApply.error).toMatch(/uncommitted/i);
      expect(runGit(['rev-parse', 'HEAD'], localRepo)).not.toBe(expectedRemoteHead);

      // Clean working tree -> applyUpdate pulls cleanly to origin/main
      fs.unlinkSync(path.join(localRepo, 'scratch.txt'));
      process.env.MINDFLOW_SKIP_BUILD = '1';

      const events: UpdateProgressEvent[] = [];
      const applied = await applyUpdate(
        userDataDir,
        (e) => events.push(e),
        { skipMacPackage: true },
      );
      expect(applied.ok).toBe(true);
      expect(applied.updated).toBe(true);
      expect(applied.newCommit).toBe(expectedRemoteHead);
      expect(runGit(['rev-parse', 'HEAD'], localRepo)).toBe(expectedRemoteHead);
      expect(events.some((e) => e.stage === 'pulling')).toBe(true);
      expect(events.some((e) => e.stage === 'done')).toBe(true);

      const afterCheck = await checkForUpdates(userDataDir);
      expect(afterCheck.ok).toBe(true);
      expect(afterCheck.behindCount).toBe(0);
    } finally {
      if (prevSkipBuild === undefined) {
        delete process.env.MINDFLOW_SKIP_BUILD;
      } else {
        process.env.MINDFLOW_SKIP_BUILD = prevSkipBuild;
      }
      if (prevRepoEnv === undefined) {
        delete process.env.MINDFLOW_REPO_DIR;
      } else {
        process.env.MINDFLOW_REPO_DIR = prevRepoEnv;
      }
      fs.rmSync(tmpBase, { recursive: true, force: true });
    }
  });
});
