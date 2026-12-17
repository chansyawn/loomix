import { useLayoutEffect, useRef, useState, type PointerEvent } from "react";

const clampZoom = (value: number) => Math.min(3, Math.max(1, value));

export function useMapViewport(map: { width: number; height: number }) {
  const viewport = useRef<HTMLDivElement>(null);
  const [bounds, setBounds] = useState({ width: 0, height: 0 });
  const [zoom, setZoom] = useState(1);
  const drag = useRef<{ x: number; y: number; left: number; top: number } | null>(null);
  const anchor = useRef<{ x: number; y: number; left: number; top: number } | null>(null);
  const narrow = bounds.width < 580;
  const bottom = narrow ? 64 : 24;
  const scale = Math.max(
    0,
    Math.min(
      (bounds.width - (narrow ? 32 : 112)) / map.width,
      (bounds.height - 24 - bottom) / map.height,
    ),
  );
  const width = map.width * scale * zoom;
  const height = map.height * scale * zoom;

  useLayoutEffect(() => {
    const element = viewport.current!;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setBounds({ width, height });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  function resize(next: number, left = bounds.width / 2, top = (bounds.height + 24 - bottom) / 2) {
    const element = viewport.current!;
    if (clampZoom(next) === zoom || !width) return;
    anchor.current = {
      x: (element.scrollLeft + left - (element.scrollWidth - width) / 2) / width,
      y: (element.scrollTop + top - (element.scrollHeight - height + 24 - bottom) / 2) / height,
      left,
      top,
    };
    setZoom(clampZoom(next));
  }

  useLayoutEffect(() => {
    const element = viewport.current!;
    if (!anchor.current) return;
    const { x, y, left, top } = anchor.current;
    element.scrollTo(
      (element.scrollWidth - width) / 2 + x * width - left,
      (element.scrollHeight - height + 24 - bottom) / 2 + y * height - top,
    );
    anchor.current = null;
  }, [width, height, bottom]);

  const pinch = useRef<number | null>(null);
  useLayoutEffect(() => {
    const element = viewport.current!;
    function handleTouch(event: TouchEvent) {
      if (event.touches.length !== 2) {
        pinch.current = null;
        return;
      }
      event.preventDefault();
      const [first, second] = event.touches;
      const distance = Math.hypot(first.clientX - second.clientX, first.clientY - second.clientY);
      if (!distance) return;
      pinch.current ??= distance / zoom;
      const rect = element.getBoundingClientRect();
      resize(
        distance / pinch.current,
        (first.clientX + second.clientX) / 2 - rect.left,
        (first.clientY + second.clientY) / 2 - rect.top,
      );
    }
    const events = ["touchstart", "touchmove", "touchend", "touchcancel"] as const;
    for (const name of events) element.addEventListener(name, handleTouch, { passive: false });
    return () => {
      for (const name of events) element.removeEventListener(name, handleTouch);
    };
  }, [resize, zoom]);

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== "mouse" || event.button !== 0 || zoom === 1) return;
    drag.current = {
      x: event.clientX,
      y: event.clientY,
      left: event.currentTarget.scrollLeft,
      top: event.currentTarget.scrollTop,
    };
  }
  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    if (!drag.current || event.buttons !== 1 || event.pointerType !== "mouse") return;
    const deltaX = drag.current.x - event.clientX;
    const deltaY = drag.current.y - event.clientY;
    if (Math.hypot(deltaX, deltaY) < 4 && !event.currentTarget.hasPointerCapture(event.pointerId))
      return;
    event.currentTarget.setPointerCapture(event.pointerId);
    event.currentTarget.scrollTo(drag.current.left + deltaX, drag.current.top + deltaY);
  }
  function stopDrag() {
    drag.current = null;
  }
  return {
    width,
    height,
    zoom,
    resize,
    narrow,
    viewportProps: {
      ref: viewport,
      onPointerDown,
      onPointerMove,
      onPointerUp: stopDrag,
      onPointerCancel: stopDrag,
    },
  };
}
