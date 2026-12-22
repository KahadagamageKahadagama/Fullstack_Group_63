import { useRef, useState } from "react";
import type { ReactNode, WheelEvent, PointerEvent } from "react";

const MIN_SCALE = 0.6;
const MAX_SCALE = 2.5;

export default function ZoomPanStage({ children }: { children: ReactNode }) {
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const dragRef = useRef<{ startX: number; startY: number; originX: number; originY: number } | null>(null);
  const [dragging, setDragging] = useState(false);

  function clampScale(value: number) {
    return Math.min(MAX_SCALE, Math.max(MIN_SCALE, value));
  }

  function handleWheel(e: WheelEvent<HTMLDivElement>) {
    e.preventDefault();
    setScale((prev) => clampScale(prev - e.deltaY * 0.0015));
  }

  function handlePointerDown(e: PointerEvent<HTMLDivElement>) {
    (e.target as Element).setPointerCapture(e.pointerId);
    dragRef.current = { startX: e.clientX, startY: e.clientY, originX: offset.x, originY: offset.y };
    setDragging(true);
  }

  function handlePointerMove(e: PointerEvent<HTMLDivElement>) {
    if (!dragRef.current) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    setOffset({ x: dragRef.current.originX + dx, y: dragRef.current.originY + dy });
  }

  function handlePointerUp() {
    dragRef.current = null;
    setDragging(false);
  }

  function zoomBy(delta: number) {
    setScale((prev) => clampScale(prev + delta));
  }

  function reset() {
    setScale(1);
    setOffset({ x: 0, y: 0 });
  }

  return (
    <div className="zoom-stage">
      <div
        className={dragging ? "zoom-viewport dragging" : "zoom-viewport"}
        onWheel={handleWheel}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
      >
        <div
          className="zoom-content"
          style={{ transform: `translate(${offset.x}px, ${offset.y}px) scale(${scale})` }}
        >
          {children}
        </div>
      </div>
      <div className="zoom-controls">
        <button type="button" onClick={() => zoomBy(-0.2)} aria-label="Zoom out">−</button>
        <button type="button" onClick={reset} aria-label="Reset view">Reset</button>
        <button type="button" onClick={() => zoomBy(0.2)} aria-label="Zoom in">+</button>
      </div>
    </div>
  );
}