import React, { useEffect, useRef, useState } from 'react';
import { ProgressStyle, TaskProgress } from '../../model/types';
import { getContrastInk } from '../../utils/colorContrast';

interface TaskProgressIndicatorProps {
  nodeId: string;
  progress: TaskProgress;
  styleType?: ProgressStyle;
  color: string;
  size?: number;
  testId?: string | null;
  onToggle?: () => void;
}

export const TaskProgressIndicator: React.FC<TaskProgressIndicatorProps> = ({
  nodeId,
  progress,
  styleType = 'ring',
  color,
  size = 16,
  testId,
  onToggle,
}) => {
  const [celebrating, setCelebrating] = useState(false);
  const prevCompletedRef = useRef(progress.completed);

  useEffect(() => {
    const justFinishedAll =
      progress.total > 0 &&
      progress.completed === progress.total &&
      prevCompletedRef.current < progress.total;
    prevCompletedRef.current = progress.completed;
    if (justFinishedAll) {
      setCelebrating(true);
      const t = setTimeout(() => setCelebrating(false), 460);
      return () => clearTimeout(t);
    }
  }, [progress.completed, progress.total]);

  if (progress.total === 0) return null;

  const fraction = Math.max(0, Math.min(1, progress.completed / progress.total));
  const isComplete = fraction >= 0.999;
  const checkInk = getContrastInk(color);
  const ariaLabel = `${progress.completed} of ${progress.total} subtasks completed`;
  const titleText = onToggle
    ? `${progress.completed}/${progress.total} subtasks completed · Click to toggle all`
    : `${progress.completed}/${progress.total} subtasks completed`;
  const resolvedTestId = testId === undefined ? `task-progress-${nodeId}` : testId ?? undefined;

  if (styleType === 'bar') {
    return (
      <div
        className="mf-progress-bar-track"
        title={titleText}
        aria-label={ariaLabel}
        data-testid={resolvedTestId}
      >
        <div
          className="mf-progress-bar-fill"
          style={{
            width: `${Math.round(fraction * 100)}%`,
            background: color,
          }}
        />
      </div>
    );
  }

  const interactiveProps = onToggle
    ? {
        type: 'button' as const,
        onMouseDown: (e: React.MouseEvent) => e.stopPropagation(),
        onClick: (e: React.MouseEvent) => {
          e.stopPropagation();
          onToggle();
        },
      }
    : {};

  if (styleType === 'pill') {
    const Wrapper = onToggle ? 'button' : 'span';
    return (
      <Wrapper
        {...interactiveProps}
        title={titleText}
        aria-label={ariaLabel}
        data-testid={resolvedTestId}
        className={celebrating ? 'mf-ring-celebrate' : undefined}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          height: 16,
          padding: '0 5px',
          borderRadius: 999,
          fontSize: 10,
          fontWeight: 600,
          fontFamily: 'var(--font-mono)',
          lineHeight: 1,
          color: isComplete ? checkInk : color,
          background: isComplete ? color : `${color}20`,
          border: `1px solid ${color}45`,
          cursor: onToggle ? 'pointer' : 'default',
          flexShrink: 0,
        }}
      >
        {progress.completed}/{progress.total}
      </Wrapper>
    );
  }

  if (styleType === 'pie') {
    const r = 6.2;
    const angle = fraction * Math.PI * 2;
    const x = 8 + r * Math.sin(angle);
    const y = 8 - r * Math.cos(angle);
    const largeArc = fraction > 0.5 ? 1 : 0;
    const piePath =
      isComplete || fraction <= 0.001
        ? ''
        : `M 8 8 L 8 ${8 - r} A ${r} ${r} 0 ${largeArc} 1 ${x.toFixed(2)} ${y.toFixed(2)} Z`;
    const Wrapper = onToggle ? 'button' : 'span';

    return (
      <Wrapper
        {...interactiveProps}
        title={titleText}
        aria-label={ariaLabel}
        data-testid={resolvedTestId}
        className={celebrating ? 'mf-ring-celebrate' : undefined}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: size,
          height: size,
          cursor: onToggle ? 'pointer' : 'default',
          flexShrink: 0,
        }}
      >
        <svg width={size} height={size} viewBox="0 0 16 16">
          <circle
            cx="8"
            cy="8"
            r={r}
            fill={isComplete ? color : 'none'}
            stroke={fraction > 0 ? color : 'var(--border-strong)'}
            strokeWidth="1.5"
          />
          {piePath && <path d={piePath} fill={color} />}
          {isComplete && (
            <path
              d="M5.1 8.1L7.1 10.1L11 5.9"
              fill="none"
              stroke={checkInk}
              strokeWidth="1.7"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}
        </svg>
      </Wrapper>
    );
  }

  // Default: MindNode-style radial progress ring (fills with crisp checkmark at 100%)
  const ringRadius = 6;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const Wrapper = onToggle ? 'button' : 'span';
  return (
    <Wrapper
      {...interactiveProps}
      title={titleText}
      aria-label={ariaLabel}
      data-testid={resolvedTestId}
      className={celebrating ? 'mf-ring-celebrate' : undefined}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: size,
        height: size,
        cursor: onToggle ? 'pointer' : 'default',
        flexShrink: 0,
      }}
    >
      <svg width={size} height={size} viewBox="0 0 16 16">
        <circle
          cx="8"
          cy="8"
          r={ringRadius}
          fill={isComplete ? color : 'none'}
          stroke={isComplete ? color : 'var(--border-strong)'}
          strokeWidth="1.8"
        />
        {!isComplete && fraction > 0 && (
          <circle
            cx="8"
            cy="8"
            r={ringRadius}
            fill="none"
            stroke={color}
            strokeWidth="2"
            strokeLinecap="round"
            strokeDasharray={ringCircumference}
            strokeDashoffset={ringCircumference * (1 - fraction)}
            transform="rotate(-90 8 8)"
            style={{ transition: 'stroke-dashoffset 180ms var(--ease-ui)' }}
          />
        )}
        {isComplete && (
          <path
            d="M5.1 8.1L7.1 10.1L11 5.9"
            fill="none"
            stroke={checkInk}
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
      </svg>
    </Wrapper>
  );
};
