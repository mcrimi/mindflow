import React, { useEffect, useRef, useState } from 'react';
import { CheckboxStyle, TaskStatus } from '../../model/types';
import { getContrastInk } from '../../utils/colorContrast';

interface TaskCheckboxProps {
  nodeId: string;
  title: string;
  status: TaskStatus;
  styleType?: CheckboxStyle;
  color: string;
  size?: number;
  testId?: string;
  onToggle: () => void;
}

const SPARK_ANGLES = [0, 60, 120, 180, 240, 300];

export const TaskCheckbox: React.FC<TaskCheckboxProps> = ({
  title,
  status,
  styleType = 'circle',
  color,
  size = 15,
  testId,
  onToggle,
}) => {
  const prevStatusRef = useRef<TaskStatus>(status);
  const [justCompleted, setJustCompleted] = useState(false);

  useEffect(() => {
    if (prevStatusRef.current !== 'done' && status === 'done') {
      setJustCompleted(true);
      const timer = setTimeout(() => setJustCompleted(false), 380);
      prevStatusRef.current = status;
      return () => clearTimeout(timer);
    }
    prevStatusRef.current = status;
  }, [status]);

  const isDone = status === 'done';
  const isInProgress = status === 'in-progress';
  const isCancelled = status === 'cancelled';
  const checkInk = getContrastInk(color);

  const renderShape = () => {
    if (styleType === 'radial') {
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden="true">
          <circle
            cx="8"
            cy="8"
            r="6.2"
            fill={isDone ? color : 'none'}
            stroke={isDone || isInProgress ? color : 'var(--text-muted)'}
            strokeWidth="1.5"
          />
          {isInProgress && (
            <path
              d="M 8 2.8 A 5.2 5.2 0 0 1 8 13.2 Z"
              fill={color}
            />
          )}
          {isDone && (
            <path
              className="mf-check-path"
              d="M 4.8 8.2 L 7 10.4 L 11.4 5.8"
              fill="none"
              stroke={checkInk}
              strokeWidth="1.9"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}
          {isCancelled && (
            <path
              d="M 5.4 5.4 L 10.6 10.6"
              fill="none"
              stroke="var(--text-muted)"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          )}
        </svg>
      );
    }

    if (styleType === 'diamond') {
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden="true">
          <rect
            x="3.2"
            y="3.2"
            width="9.6"
            height="9.6"
            rx="2.2"
            transform="rotate(45 8 8)"
            fill={isDone ? color : isInProgress ? `${color}30` : 'none'}
            stroke={isDone || isInProgress ? color : 'var(--text-muted)'}
            strokeWidth="1.45"
          />
          {isInProgress && (
            <circle cx="8" cy="8" r="2.2" fill={color} />
          )}
          {isDone && (
            <path
              className="mf-check-path"
              d="M 5 8.1 L 7.1 10.2 L 11.1 5.9"
              fill="none"
              stroke={checkInk}
              strokeWidth="1.85"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}
          {isCancelled && (
            <path
              d="M 5.6 8 L 10.4 8"
              fill="none"
              stroke="var(--text-muted)"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          )}
        </svg>
      );
    }

    const rx = styleType === 'circle' ? 7 : 3.5;
    return (
      <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden="true">
        <rect
          x="1.5"
          y="1.5"
          width="13"
          height="13"
          rx={rx}
          fill={isDone ? color : 'none'}
          stroke={isDone || isInProgress ? color : 'var(--text-muted)'}
          strokeWidth="1.5"
        />
        {isInProgress && (
          <path
            d={
              styleType === 'circle'
                ? 'M 8 3.2 A 4.8 4.8 0 0 1 8 12.8 Z'
                : 'M 4 4 H 8 V 12 H 4 Z'
            }
            fill={color}
          />
        )}
        {isDone && (
          <path
            className="mf-check-path"
            d="M 4.6 8.2 L 6.9 10.4 L 11.4 5.7"
            fill="none"
            stroke={checkInk}
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
        {isCancelled && (
          <path
            d="M 5.2 10.8 L 10.8 5.2"
            fill="none"
            stroke="var(--text-muted)"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        )}
      </svg>
    );
  };

  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={isDone}
      aria-label={`Toggle task ${title}`}
      data-testid={testId}
      data-task-status={status}
      className={justCompleted ? 'mf-task-just-done' : undefined}
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation();
        onToggle();
      }}
      style={{
        position: 'relative',
        width: size,
        height: size,
        flexShrink: 0,
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {renderShape()}
      {justCompleted &&
        SPARK_ANGLES.map((deg) => (
          <span
            key={deg}
            className="mf-spark-dot"
            style={
              {
                background: color,
                '--spark-angle': `${deg}deg`,
              } as React.CSSProperties
            }
          />
        ))}
    </button>
  );
};
