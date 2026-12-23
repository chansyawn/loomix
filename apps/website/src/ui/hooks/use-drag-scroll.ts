import { useRef, type MouseEvent, type PointerEvent } from "react";

interface DragStart {
  pointerId: number;
  x: number;
  y: number;
  left: number;
  top: number;
}

export function useDragScroll(enabled: boolean) {
  const start = useRef<DragStart | null>(null);
  const moved = useRef(false);

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    moved.current = false;
    if (!enabled || event.pointerType !== "mouse" || event.button !== 0) return;
    start.current = {
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      left: event.currentTarget.scrollLeft,
      top: event.currentTarget.scrollTop,
    };
  }

  function stop(event: PointerEvent<HTMLDivElement>) {
    if (start.current?.pointerId !== event.pointerId) return;
    start.current = null;
    delete event.currentTarget.dataset.dragging;
  }

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    const origin = start.current;
    if (origin?.pointerId !== event.pointerId) return;
    if (!enabled || event.buttons !== 1) return stop(event);
    const deltaX = origin.x - event.clientX;
    const deltaY = origin.y - event.clientY;
    const viewport = event.currentTarget;
    if (!moved.current) {
      if (Math.hypot(deltaX, deltaY) < 4) return;
      moved.current = true;
      viewport.setPointerCapture(event.pointerId);
      viewport.dataset.dragging = "";
    }
    viewport.scrollTo(origin.left + deltaX, origin.top + deltaY);
  }

  function onClickCapture(event: MouseEvent<HTMLDivElement>) {
    if (moved.current && event.detail > 0) {
      event.preventDefault();
      event.stopPropagation();
    }
  }

  return {
    onPointerDown,
    onPointerMove,
    onPointerUp: stop,
    onPointerCancel: stop,
    onLostPointerCapture: stop,
    onClickCapture,
  };
}
