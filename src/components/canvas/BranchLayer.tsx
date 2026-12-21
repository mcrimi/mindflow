import React, { useEffect, useRef } from 'react';
import { LayoutBranch } from '../../layout/engine';
import { computeBranchPath } from '../../layout/geometry';
import { BranchStyle, LayoutMode, Side } from '../../model/types';

export interface PreviewBranchSpec {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  toEndX?: number;
  depth: number;
  side: Side;
  color: string;
  layoutMode: LayoutMode;
  fromUnderline?: boolean;
  toUnderline?: boolean;
}

interface BranchLayerProps {
  docId: string;
  branches: LayoutBranch[];
  branchStyle: BranchStyle;
  dimmedIds: Set<string>;
  hiddenBranchIds?: Set<string>;
  previewBranch?: PreviewBranchSpec | null;
}

export const BranchLayer: React.FC<BranchLayerProps> = React.memo(
  ({ docId, branches, branchStyle, dimmedIds, hiddenBranchIds, previewBranch }) => {
    const seenDocRef = useRef<string | null>(null);
    const seenBranchIdsRef = useRef<Set<string>>(new Set());

    if (seenDocRef.current !== docId) {
      seenDocRef.current = docId;
      seenBranchIdsRef.current = new Set(branches.map((b) => b.id));
    }

    const newlyAdded = new Set<string>();
    for (const b of branches) {
      if (!seenBranchIdsRef.current.has(b.id)) {
        newlyAdded.add(b.id);
      }
    }

    useEffect(() => {
      seenBranchIdsRef.current = new Set(branches.map((b) => b.id));
    }, [branches]);

    const previewShape = previewBranch
      ? computeBranchPath(
          {
            id: 'preview-branch',
            fromId: 'preview-from',
            toId: 'preview-to',
            strokeStyle: 'solid',
            ...previewBranch,
          },
          branchStyle,
        )
      : null;

    return (
      <svg className="mf-svg-layer" width="1" height="1">
        {branches.map((branch) => {
          if (hiddenBranchIds?.has(branch.id)) return null;
          const shape = computeBranchPath(branch, branchStyle);
          const isDimmed = dimmedIds.has(branch.toId) && dimmedIds.has(branch.fromId);
          const partialDim = dimmedIds.has(branch.toId);
          const opacity = isDimmed || partialDim ? 0.14 : 0.94;
          const dashArray =
            branch.strokeStyle === 'dashed'
              ? '6 5'
              : branch.strokeStyle === 'dotted'
                ? '2 4'
                : undefined;
          const isFresh = newlyAdded.has(branch.id) && !dashArray;

          if (shape.kind === 'fill') {
            return (
              <path
                key={branch.id}
                d={shape.d}
                fill={branch.color}
                opacity={opacity}
                style={{ transition: 'opacity 100ms ease' }}
              />
            );
          }

          return (
            <path
              key={branch.id}
              d={shape.d}
              fill="none"
              stroke={branch.color}
              strokeWidth={shape.strokeWidth}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray={dashArray}
              pathLength={isFresh ? 1 : undefined}
              className={isFresh ? 'mf-branch-draw' : undefined}
              opacity={opacity}
              style={{ transition: 'opacity 100ms ease' }}
            />
          );
        })}

        {previewBranch && previewShape && (
          <path
            d={previewShape.d}
            fill={previewShape.kind === 'fill' ? previewBranch.color : 'none'}
            stroke={previewShape.kind === 'stroke' ? previewBranch.color : 'none'}
            strokeWidth={previewShape.kind === 'stroke' ? previewShape.strokeWidth : undefined}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray={previewShape.kind === 'stroke' ? '5 4' : undefined}
            opacity={0.78}
          />
        )}
      </svg>
    );
  },
);
