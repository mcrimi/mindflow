import React, { useEffect, useRef } from 'react';
import { ChevronDown, ChevronUp, Search, X } from 'lucide-react';
import { useMindStore } from '../../store/useMindStore';

export const SearchBar: React.FC = () => {
  const open = useMindStore((s) => s.searchOpen);
  const query = useMindStore((s) => s.searchQuery);
  const matches = useMindStore((s) => s.searchMatchIds);
  const activeIndex = useMindStore((s) => s.searchActiveIndex);

  const setSearchOpen = useMindStore((s) => s.setSearchOpen);
  const setSearchQuery = useMindStore((s) => s.setSearchQuery);
  const stepSearchMatch = useMindStore((s) => s.stepSearchMatch);

  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      requestAnimationFrame(() => {
        inputRef.current?.focus();
        inputRef.current?.select();
      });
    }
  }, [open]);

  useEffect(() => {
    if (!open || matches.length === 0) return;
    const activeId = matches[activeIndex];
    if (activeId) {
      window.dispatchEvent(
        new CustomEvent('mindflow:pan-to-node', { detail: { nodeId: activeId } }),
      );
    }
  }, [open, matches, activeIndex]);

  if (!open) return null;

  return (
    <div className="mf-search-bar" data-testid="search-bar">
      <Search size={13.5} style={{ color: 'var(--text-muted)' }} />
      <input
        ref={inputRef}
        data-testid="search-bar-input"
        placeholder="Find in nodes, notes, tags..."
        value={query}
        onChange={(e) => setSearchQuery(e.target.value)}
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === 'Escape') {
            setSearchOpen(false);
          } else if (e.key === 'Enter') {
            e.preventDefault();
            stepSearchMatch(e.shiftKey ? -1 : 1);
          }
        }}
        style={{
          width: 190,
          background: 'transparent',
          border: 'none',
          outline: 'none',
          fontSize: 12.5,
          color: 'var(--text-primary)',
        }}
      />
      <span
        data-testid="search-match-count"
        style={{
          fontSize: 11,
          fontFamily: 'var(--font-mono)',
          color: 'var(--text-muted)',
          minWidth: 42,
          textAlign: 'right',
        }}
      >
        {matches.length > 0 ? `${activeIndex + 1}/${matches.length}` : query ? '0/0' : ''}
      </span>
      <button
        type="button"
        className="mf-icon-btn"
        aria-label="Previous match"
        onClick={() => stepSearchMatch(-1)}
        style={{ height: 22, width: 22 }}
      >
        <ChevronUp size={13} />
      </button>
      <button
        type="button"
        className="mf-icon-btn"
        aria-label="Next match"
        onClick={() => stepSearchMatch(1)}
        style={{ height: 22, width: 22 }}
      >
        <ChevronDown size={13} />
      </button>
      <button
        type="button"
        className="mf-icon-btn"
        aria-label="Close search"
        onClick={() => setSearchOpen(false)}
        style={{ height: 22, width: 22 }}
      >
        <X size={13} />
      </button>
    </div>
  );
};
