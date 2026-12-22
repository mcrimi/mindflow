import React from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useMindStore } from '../../store/useMindStore';

export const ToastHost: React.FC = () => {
  const toasts = useMindStore((s) => s.toasts);
  const dismissToast = useMindStore((s) => s.dismissToast);

  if (toasts.length === 0) return null;

  return (
    <div className="mf-toast-host">
      {toasts.map((t) => (
        <div key={t.id} className="mf-toast" data-testid="toast-item">
          {t.tone === 'success' ? (
            <CheckCircle2 size={14} style={{ color: 'var(--ink)' }} />
          ) : t.tone === 'error' ? (
            <AlertCircle size={14} style={{ color: 'var(--editorial-red)' }} />
          ) : (
            <Info size={14} style={{ color: 'var(--ink)' }} />
          )}
          <span>{t.message}</span>
          <button
            type="button"
            onClick={() => dismissToast(t.id)}
            style={{ color: 'var(--text-muted)', display: 'inline-flex' }}
          >
            <X size={12} />
          </button>
        </div>
      ))}
    </div>
  );
};
