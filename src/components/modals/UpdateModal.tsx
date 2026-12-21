import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Download,
  FolderGit2,
  GitBranch,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Terminal,
  X,
} from 'lucide-react';
import {
  getDesktopBridge,
  UpdateApplyResult,
  UpdateCheckResult,
  UpdaterInfo,
  UpdateProgressEvent,
} from '../../io/platform';
import { useMindStore } from '../../store/useMindStore';
import { flushRecoverySnapshot } from '../../utils/recovery';

function formatShortDate(iso: string): string {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return '';
  }
}

export const UpdateModal: React.FC = () => {
  const open = useMindStore((s) => s.updateModalOpen);
  const setOpen = useMindStore((s) => s.setUpdateModalOpen);
  const setUpdateAvailableCount = useMindStore((s) => s.setUpdateAvailableCount);
  const isDirty = useMindStore((s) => s.isDirty);
  const docTitle = useMindStore((s) => s.document.title);

  const [info, setInfo] = useState<UpdaterInfo | null>(null);
  const [checkResult, setCheckResult] = useState<UpdateCheckResult | null>(null);
  const [checking, setChecking] = useState(false);
  const [applying, setApplying] = useState(false);
  const [progress, setProgress] = useState<UpdateProgressEvent | null>(null);
  const [logs, setLogs] = useState<string[]>([]);
  const [applyResult, setApplyResult] = useState<UpdateApplyResult | null>(null);

  const bridge = getDesktopBridge();
  const updater = bridge?.updater;

  const runCheck = useCallback(async () => {
    if (!updater) return;
    setChecking(true);
    setApplyResult(null);
    setProgress(null);
    setLogs([]);
    try {
      const [infoRes, res] = await Promise.all([updater.getInfo(), updater.check()]);
      setInfo(infoRes);
      setCheckResult(res);
      if (res.ok) {
        setUpdateAvailableCount(res.behindCount);
      }
    } catch (err) {
      setCheckResult({
        ok: false,
        repoDir: info?.repoDir ?? null,
        branch: 'main',
        currentCommit: '',
        currentShortCommit: '',
        remoteCommit: '',
        remoteShortCommit: '',
        aheadCount: 0,
        behindCount: 0,
        dirty: false,
        dirtyFiles: [],
        commits: [],
        checkedAt: new Date().toISOString(),
        error: err instanceof Error ? err.message : 'Failed to check for updates.',
      });
    } finally {
      setChecking(false);
    }
  }, [updater, setUpdateAvailableCount, info?.repoDir]);

  useEffect(() => {
    if (!open || !updater) return;
    void runCheck();
    const unsub = updater.onProgress((evt) => {
      setProgress(evt);
      if (evt.logLine) {
        const line = evt.logLine;
        setLogs((prev) => [...prev.slice(-30), line]);
      }
    });
    return () => unsub();
  }, [open, updater, runCheck]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !applying) {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, applying, setOpen]);

  if (!open) return null;

  const handlePickRepo = async () => {
    if (!updater || applying) return;
    const picked = await updater.pickRepoDir();
    if (picked.canceled) return;
    if (!picked.ok) {
      setCheckResult((prev) => ({
        ok: false,
        repoDir: prev?.repoDir ?? null,
        branch: prev?.branch ?? 'main',
        currentCommit: prev?.currentCommit ?? '',
        currentShortCommit: prev?.currentShortCommit ?? '',
        remoteCommit: prev?.remoteCommit ?? '',
        remoteShortCommit: prev?.remoteShortCommit ?? '',
        aheadCount: 0,
        behindCount: 0,
        dirty: false,
        dirtyFiles: [],
        commits: [],
        checkedAt: new Date().toISOString(),
        error: picked.error ?? 'Selected folder is not a git repository.',
      }));
      return;
    }
    await runCheck();
  };

  const handleApply = async () => {
    if (!updater || applying || checking) return;
    setApplying(true);
    setApplyResult(null);
    setLogs([]);
    try {
      // Guarantee current map & unsaved edits are safely backed up to disk before updating or relaunching
      await flushRecoverySnapshot('pre-update');
      const res = await updater.apply();
      setApplyResult(res);
      if (res.ok && res.updated) {
        setUpdateAvailableCount(0);
      }
    } catch (err) {
      setApplyResult({
        ok: false,
        updated: false,
        mode: 'build-only',
        previousCommit: checkResult?.currentCommit ?? '',
        newCommit: checkResult?.currentCommit ?? '',
        requiresRelaunch: false,
        message: err instanceof Error ? err.message : 'Update failed.',
        error: err instanceof Error ? err.message : 'Update failed.',
      });
    } finally {
      setApplying(false);
    }
  };

  const handleRelaunch = async () => {
    if (!updater) return;
    await flushRecoverySnapshot('pre-update');
    await updater.relaunch();
  };

  const versionLabel = info?.buildInfo.version ? `v${info.buildInfo.version}` : 'v1.0.0';
  const commitBadge =
    checkResult?.currentShortCommit ||
    (info?.buildInfo.shortCommit && info.buildInfo.shortCommit !== 'unknown'
      ? info.buildInfo.shortCommit
      : 'local');

  return (
    <div
      className="mf-modal-backdrop"
      onMouseDown={() => {
        if (!applying) setOpen(false);
      }}
    >
      <div
        className="mf-modal-card"
        data-testid="update-modal"
        style={{ width: 520 }}
        onMouseDown={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '12px 16px',
            borderBottom: '1px solid var(--border-subtle)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Download size={15} style={{ color: 'var(--accent)' }} />
            <span style={{ fontWeight: 600, fontSize: 13.5 }}>Check for Updates</span>
            <span
              style={{
                fontSize: 11,
                fontFamily: 'var(--font-mono)',
                color: 'var(--text-muted)',
                background: 'var(--node-bg)',
                border: '1px solid var(--border-subtle)',
                padding: '1px 7px',
                borderRadius: 999,
              }}
            >
              {versionLabel} · {commitBadge}
            </span>
          </div>
          <button
            type="button"
            className="mf-icon-btn"
            aria-label="Close update modal"
            disabled={applying}
            onClick={() => setOpen(false)}
          >
            <X size={14} />
          </button>
        </div>

        {/* Body */}
        <div
          style={{
            padding: 16,
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
            overflowY: 'auto',
          }}
        >
          {!updater ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div
                style={{
                  padding: '10px 12px',
                  borderRadius: 'var(--radius-sm)',
                  background: 'var(--node-bg)',
                  border: '1px solid var(--border-subtle)',
                  fontSize: 12.5,
                  color: 'var(--text-secondary)',
                  lineHeight: 1.5,
                }}
              >
                One-click pure-git self-updates run inside the local macOS MindFlow desktop app
                (with zero external servers). Pull &amp; rebuild from your clone anytime:
              </div>
              <div
                style={{
                  padding: '9px 12px',
                  borderRadius: 'var(--radius-sm)',
                  background: 'var(--canvas-bg)',
                  border: '1px solid var(--border-subtle)',
                  fontFamily: 'var(--font-mono)',
                  fontSize: 11.5,
                  color: 'var(--text-primary)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                }}
              >
                <Terminal size={13} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
                <span>git pull --ff-only &amp;&amp; npm install &amp;&amp; npm run package:mac</span>
              </div>
            </div>
          ) : (
            <>
              {/* Linked Local Git Repo Row */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  padding: '8px 10px',
                  borderRadius: 'var(--radius-sm)',
                  background: 'var(--canvas-bg)',
                  border: '1px solid var(--border-subtle)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                  <FolderGit2 size={14} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
                  <div style={{ minWidth: 0 }}>
                    <div
                      style={{
                        fontSize: 10.5,
                        color: 'var(--text-muted)',
                        textTransform: 'uppercase',
                        letterSpacing: '0.04em',
                      }}
                    >
                      Git Clone
                    </div>
                    <div
                      title={checkResult?.repoDir ?? info?.repoDir ?? ''}
                      style={{
                        fontSize: 11.5,
                        fontFamily: 'var(--font-mono)',
                        color: 'var(--text-secondary)',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {checkResult?.repoDir ?? info?.repoDir ?? 'Not linked'}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  className="mf-btn"
                  data-testid="updater-pick-repo-btn"
                  disabled={applying}
                  onClick={() => void handlePickRepo()}
                  style={{ height: 26, fontSize: 11.5, flexShrink: 0 }}
                >
                  Change Folder
                </button>
              </div>

              {/* Checking indicator */}
              {checking && (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    padding: '12px',
                    borderRadius: 'var(--radius-sm)',
                    background: 'var(--node-bg)',
                    border: '1px solid var(--border-subtle)',
                    fontSize: 12.5,
                    color: 'var(--text-secondary)',
                  }}
                >
                  <RefreshCw size={14} className="mf-spin" />
                  <span>Fetching latest commits from origin...</span>
                </div>
              )}

              {/* Error state */}
              {!checking && checkResult && !checkResult.ok && (
                <div
                  data-testid="updater-error"
                  style={{
                    padding: '10px 12px',
                    borderRadius: 'var(--radius-sm)',
                    background: 'rgba(239, 68, 68, 0.1)',
                    border: '1px solid rgba(239, 68, 68, 0.35)',
                    color: 'var(--text-primary)',
                    fontSize: 12,
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 8,
                    lineHeight: 1.45,
                  }}
                >
                  <AlertTriangle size={15} style={{ color: '#f87171', flexShrink: 0, marginTop: 1 }} />
                  <span>{checkResult.error}</span>
                </div>
              )}

              {/* Dirty tree warning */}
              {!checking && checkResult?.ok && checkResult.dirty && (
                <div
                  data-testid="updater-dirty-warning"
                  style={{
                    padding: '10px 12px',
                    borderRadius: 'var(--radius-sm)',
                    background: 'rgba(245, 158, 11, 0.1)',
                    border: '1px solid rgba(245, 158, 11, 0.35)',
                    fontSize: 12,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 4,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600 }}>
                    <AlertTriangle size={14} style={{ color: '#fbbf24' }} />
                    <span>Uncommitted local modifications detected</span>
                  </div>
                  <div style={{ color: 'var(--text-secondary)', fontSize: 11.5 }}>
                    Commit or stash your changes before auto-updating from git:
                  </div>
                  <div
                    style={{
                      fontFamily: 'var(--font-mono)',
                      fontSize: 11,
                      color: 'var(--text-muted)',
                      maxHeight: 72,
                      overflowY: 'auto',
                    }}
                  >
                    {checkResult.dirtyFiles.slice(0, 6).join('\n')}
                  </div>
                </div>
              )}

              {/* Up to date */}
              {!checking &&
                checkResult?.ok &&
                checkResult.behindCount === 0 &&
                !applyResult?.updated && (
                  <div
                    data-testid="updater-up-to-date"
                    style={{
                      padding: '12px',
                      borderRadius: 'var(--radius-sm)',
                      background: 'rgba(16, 185, 129, 0.08)',
                      border: '1px solid rgba(16, 185, 129, 0.3)',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                    }}
                  >
                    <CheckCircle2 size={17} style={{ color: '#34d399', flexShrink: 0 }} />
                    <div>
                      <div style={{ fontSize: 12.5, fontWeight: 600 }}>MindFlow is up to date</div>
                      <div
                        style={{
                          fontSize: 11,
                          color: 'var(--text-muted)',
                          display: 'flex',
                          alignItems: 'center',
                          gap: 6,
                          marginTop: 2,
                        }}
                      >
                        <GitBranch size={11} />
                        <span>
                          origin/{checkResult.branch} at {checkResult.currentShortCommit}
                        </span>
                      </div>
                    </div>
                  </div>
                )}

              {/* Incoming commits list */}
              {!checking && checkResult?.ok && checkResult.behindCount > 0 && !applyResult?.updated && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                    }}
                  >
                    <span style={{ fontSize: 12.5, fontWeight: 600 }}>
                      {checkResult.behindCount} update{checkResult.behindCount === 1 ? '' : 's'} available
                    </span>
                    <span
                      style={{
                        fontSize: 11,
                        fontFamily: 'var(--font-mono)',
                        color: 'var(--text-muted)',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                      }}
                    >
                      {checkResult.currentShortCommit}
                      <ArrowRight size={11} />
                      {checkResult.remoteShortCommit}
                    </span>
                  </div>

                  <div
                    data-testid="updater-changelog"
                    style={{
                      maxHeight: 184,
                      overflowY: 'auto',
                      borderRadius: 'var(--radius-sm)',
                      border: '1px solid var(--border-subtle)',
                      background: 'var(--canvas-bg)',
                    }}
                  >
                    {checkResult.commits.map((c, idx) => (
                      <div
                        key={c.hash}
                        style={{
                          padding: '7px 10px',
                          borderTop: idx > 0 ? '1px solid var(--border-subtle)' : undefined,
                          display: 'flex',
                          alignItems: 'baseline',
                          justifyContent: 'space-between',
                          gap: 10,
                          fontSize: 12,
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, minWidth: 0 }}>
                          <span
                            style={{
                              fontFamily: 'var(--font-mono)',
                              fontSize: 11,
                              color: 'var(--accent)',
                              flexShrink: 0,
                            }}
                          >
                            {c.shortHash}
                          </span>
                          <span
                            style={{
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {c.subject}
                          </span>
                        </div>
                        <span
                          style={{
                            fontSize: 10.5,
                            color: 'var(--text-muted)',
                            flexShrink: 0,
                          }}
                        >
                          {formatShortDate(c.date)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Live progress bar & log lines */}
              {(applying || progress) && !applyResult && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      fontSize: 11.5,
                      color: 'var(--text-secondary)',
                    }}
                  >
                    <span>{progress?.message ?? 'Updating...'}</span>
                    <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11 }}>
                      {progress?.percent ?? 10}%
                    </span>
                  </div>
                  <div
                    style={{
                      height: 4,
                      borderRadius: 999,
                      background: 'var(--border-subtle)',
                      overflow: 'hidden',
                    }}
                  >
                    <div
                      style={{
                        height: '100%',
                        width: `${Math.max(4, Math.min(100, progress?.percent ?? 10))}%`,
                        background: 'var(--accent)',
                        transition: 'width 180ms ease-out',
                      }}
                    />
                  </div>
                  {logs.length > 0 && (
                    <div
                      style={{
                        padding: '6px 8px',
                        borderRadius: 'var(--radius-sm)',
                        background: 'var(--canvas-bg)',
                        border: '1px solid var(--border-subtle)',
                        fontFamily: 'var(--font-mono)',
                        fontSize: 10.5,
                        color: 'var(--text-muted)',
                        maxHeight: 74,
                        overflowY: 'auto',
                        whiteSpace: 'pre-wrap',
                      }}
                    >
                      {logs.slice(-6).join('\n')}
                    </div>
                  )}
                </div>
              )}

              {/* Result banner */}
              {applyResult && (
                <div
                  data-testid="updater-apply-result"
                  style={{
                    padding: '10px 12px',
                    borderRadius: 'var(--radius-sm)',
                    background: applyResult.ok
                      ? 'rgba(16, 185, 129, 0.1)'
                      : 'rgba(239, 68, 68, 0.1)',
                    border: `1px solid ${
                      applyResult.ok ? 'rgba(16, 185, 129, 0.35)' : 'rgba(239, 68, 68, 0.35)'
                    }`,
                    fontSize: 12,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                  }}
                >
                  {applyResult.ok ? (
                    <CheckCircle2 size={15} style={{ color: '#34d399', flexShrink: 0 }} />
                  ) : (
                    <AlertTriangle size={15} style={{ color: '#f87171', flexShrink: 0 }} />
                  )}
                  <span>{applyResult.error ?? applyResult.message}</span>
                </div>
              )}

              {/* Unsaved work protection notice */}
              {isDirty && (
                <div
                  data-testid="updater-autosave-notice"
                  style={{
                    padding: '8px 11px',
                    borderRadius: 'var(--radius-sm)',
                    background: 'color-mix(in srgb, var(--accent) 10%, var(--canvas-bg))',
                    border: '1px solid color-mix(in srgb, var(--accent) 30%, transparent)',
                    fontSize: 11.5,
                    color: 'var(--text-secondary)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    lineHeight: 1.4,
                  }}
                >
                  <ShieldCheck size={14} style={{ color: 'var(--accent)', flexShrink: 0 }} />
                  <span>
                    Unsaved edits to <strong>{docTitle}</strong> will be automatically backed up
                    before updating and restored when MindFlow relaunches.
                  </span>
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '10px 16px',
            borderTop: '1px solid var(--border-subtle)',
          }}
        >
          {updater ? (
            <>
              <button
                type="button"
                className="mf-btn"
                data-testid="updater-recheck-btn"
                disabled={checking || applying}
                onClick={() => void runCheck()}
              >
                <RefreshCw size={12} />
                <span>Check Again</span>
              </button>

              <div style={{ display: 'flex', gap: 8 }}>
                {applyResult?.updated && applyResult.mode === 'build-only' ? (
                  <button
                    type="button"
                    className="mf-btn is-primary"
                    data-testid="updater-relaunch-btn"
                    onClick={() => void handleRelaunch()}
                  >
                    <RotateCcw size={13} />
                    <span>Relaunch MindFlow</span>
                  </button>
                ) : (
                  checkResult?.ok &&
                  checkResult.behindCount > 0 &&
                  !applyResult?.updated && (
                    <button
                      type="button"
                      className="mf-btn is-primary"
                      data-testid="updater-apply-btn"
                      disabled={applying || checking || checkResult.dirty}
                      onClick={() => void handleApply()}
                    >
                      <Download size={13} />
                      <span>{applying ? 'Updating...' : 'Update & Rebuild'}</span>
                    </button>
                  )
                )}
              </div>
            </>
          ) : (
            <div style={{ marginLeft: 'auto' }}>
              <button type="button" className="mf-btn" onClick={() => setOpen(false)}>
                Close
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
