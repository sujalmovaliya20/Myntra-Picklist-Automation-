import React, { useRef, useEffect } from 'react';
import { EngineStatus } from '../automationEngine';

interface FABButtonProps {
  status: EngineStatus;
  isOpen: boolean;
  position: { x: number; y: number };
  onToggleOpen: () => void;
  onPositionChange: (pos: { x: number; y: number }) => void;
}

export const FABButton: React.FC<FABButtonProps> = ({
  status,
  isOpen,
  position,
  onToggleOpen,
  onPositionChange,
}) => {
  const fabRef = useRef<HTMLDivElement>(null);

  // Stable refs for callback values to avoid listener re-attachment on renders
  const posRef = useRef(position);
  const onToggleOpenRef = useRef(onToggleOpen);
  const onPositionChangeRef = useRef(onPositionChange);

  useEffect(() => {
    posRef.current = position;
  }, [position]);

  useEffect(() => {
    onToggleOpenRef.current = onToggleOpen;
  }, [onToggleOpen]);

  useEffect(() => {
    onPositionChangeRef.current = onPositionChange;
  }, [onPositionChange]);

  // Transient drag tracking ref (NO useState, avoiding async race conditions)
  const dragRef = useRef({
    startX: 0,
    startY: 0,
    startTime: 0,
    startFabX: 0,
    startFabY: 0,
    maxDistance: 0,
    hasHandledMouseUp: false,
  });

  // Requirement 1: Attach mousedown listener to FAB element exactly ONCE on mount
  useEffect(() => {
    const fabEl = fabRef.current;
    if (!fabEl) return;

    const handleMouseDown = (e: MouseEvent) => {
      // Requirement: Primary left click only
      if (e.button !== 0) return;

      e.preventDefault();
      e.stopPropagation();

      // Requirement 2: Record startX, startY, startTime on mousedown
      dragRef.current = {
        startX: e.clientX,
        startY: e.clientY,
        startTime: Date.now(),
        startFabX: posRef.current.x,
        startFabY: posRef.current.y,
        maxDistance: 0,
        hasHandledMouseUp: false,
      };

      console.log(`[FAB] mousedown at (${e.clientX}, ${e.clientY}) | FAB pos: (${posRef.current.x}, ${posRef.current.y})`);

      // Mousemove handler during active drag
      const onMouseMove = (moveEvent: MouseEvent) => {
        const deltaX = dragRef.current.startX - moveEvent.clientX;
        const deltaY = dragRef.current.startY - moveEvent.clientY;
        const dist = Math.hypot(deltaX, deltaY);

        if (dist > dragRef.current.maxDistance) {
          dragRef.current.maxDistance = dist;
        }

        // Requirement 3: update FAB position if moved >= 5px
        if (dist >= 5) {
          const maxX = window.innerWidth - 65;
          const maxY = window.innerHeight - 65;

          const newX = Math.max(10, Math.min(maxX, dragRef.current.startFabX + deltaX));
          const newY = Math.max(10, Math.min(maxY, dragRef.current.startFabY + deltaY));

          onPositionChangeRef.current({ x: newX, y: newY });
        }
      };

      // Requirement 3 & 4 & 5: Mouseup handler with guard flag & immediate listener cleanup
      const onMouseUp = (_upEvent: MouseEvent) => {
        // FIRST: Immediately remove both mousemove and mouseup listeners from document
        document.removeEventListener('mousemove', onMouseMove);
        document.removeEventListener('mouseup', onMouseUp);

        // Requirement 5: Guard flag to prevent double execution
        if (dragRef.current.hasHandledMouseUp) return;
        dragRef.current.hasHandledMouseUp = true;

        const elapsedTime = Date.now() - dragRef.current.startTime;
        const maxDist = dragRef.current.maxDistance;

        // Requirement 6: Console log event metrics for DevTools testing
        console.log(`[FAB] mouseup - distance: ${maxDist.toFixed(1)}px, elapsed: ${elapsedTime}ms`);

        // Requirement 4: Evaluate click vs drag
        if (maxDist < 8 && elapsedTime < 400) {
          console.log('[FAB] Single click confirmed -> Toggling panel open state');
          onToggleOpenRef.current();
        } else {
          console.log('[FAB] Drag completed -> FAB position updated');
        }
      };

      // Attach mousemove and mouseup to document ONLY during active mousedown
      document.addEventListener('mousemove', onMouseMove);
      document.addEventListener('mouseup', onMouseUp);
    };

    fabEl.addEventListener('mousedown', handleMouseDown);

    return () => {
      fabEl.removeEventListener('mousedown', handleMouseDown);
    };
  }, []);

  const isRunning = status === 'running';

  return (
    <div
      className="fab-container"
      style={{
        right: `${position.x}px`,
        bottom: `${position.y}px`,
      }}
    >
      <div className="fab-tooltip" style={{ pointerEvents: 'none' }}>
        {isOpen ? 'Close Panel' : isRunning ? 'Automation Running...' : 'Open Automation Panel'}
      </div>

      <div
        ref={fabRef}
        className={`fab-btn ${isRunning ? 'running' : ''}`}
      >
        <div className="fab-badge" style={{ pointerEvents: 'none' }}>
          {isRunning ? 'RUN' : isOpen ? 'OPEN' : 'OFF'}
        </div>

        <svg className="fab-icon" viewBox="0 0 24 24" style={{ pointerEvents: 'none' }}>
          {isOpen ? (
            <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z" />
          ) : isRunning ? (
            <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 14H9V8h2v8zm4 0h-2V8h2v8z" />
          ) : (
            <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 14.5v-9l6 4.5-6 4.5z" />
          )}
        </svg>
      </div>
    </div>
  );
};
