import { useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import { useZoomViewport } from "@/features/wiki-pages/use-zoom-viewport";
import { useDragScroll } from "@/ui/hooks/use-drag-scroll";

type Point = { x: number; y: number };

export function useMapViewport(
  map: { width: number; height: number },
  regionId: number,
  selected: Point | undefined,
) {
  const { viewportProps, stageRef, zoom, controls, reset, zoomAt, centerOn } = useZoomViewport({
    id: `starsea-map-${regionId}`,
    min: 1,
    max: 3,
    step: 0.5,
    initialFocus: selected,
  });
  const viewport = viewportProps.ref;
  const [bounds, setBounds] = useState({ width: 0, height: 0 });
  const previous = useRef(selected);
  const drag = useDragScroll(zoom > 1);
  const aspectRatio = map.width / map.height;
  const fitWidth = `min(100cqw, 100cqh * ${aspectRatio})`;
  const width = Math.min(bounds.width, bounds.height * aspectRatio) * zoom;
  const height = width / aspectRatio;

  useLayoutEffect(() => {
    const element = viewport.current!;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setBounds({ width, height });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [viewport]);

  const previousBounds = useRef(bounds);
  useLayoutEffect(() => {
    if (!width) return;
    const resized = previousBounds.current.width > 0 && previousBounds.current !== bounds;
    previousBounds.current = bounds;
    if (selected && (selected !== previous.current || resized) && zoom > 1) {
      centerOn(selected);
    }
    previous.current = selected;
  }, [width, bounds, selected, zoom, centerOn]);

  const pinch = useRef<number | null>(null);
  const handleTouch = useEffectEvent((event: TouchEvent) => {
    if (event.touches.length !== 2) {
      pinch.current = null;
      return;
    }
    event.preventDefault();
    const [first, second] = event.touches;
    const distance = Math.hypot(first.clientX - second.clientX, first.clientY - second.clientY);
    if (!distance) return;
    pinch.current ??= distance / zoom;
    const next = distance / pinch.current;
    zoomAt(() => next, {
      clientX: (first.clientX + second.clientX) / 2,
      clientY: (first.clientY + second.clientY) / 2,
    });
  });

  useLayoutEffect(() => {
    const element = viewport.current!;
    const events = ["touchstart", "touchmove", "touchend", "touchcancel"] as const;
    for (const name of events) element.addEventListener(name, handleTouch, { passive: false });
    return () => {
      for (const name of events) element.removeEventListener(name, handleTouch);
    };
  }, [viewport]);

  return {
    width,
    height,
    zoom,
    stageRef,
    chartStyle: {
      width: `calc(${fitWidth} * ${zoom})`,
      aspectRatio,
      // 全图的留白也参与滚动，避免放大时星屿先向两侧偏移。
      marginInline: `calc((100cqw - ${fitWidth}) / 2)`,
      marginBlock: `calc((100cqh - ${fitWidth} / ${aspectRatio}) / 2)`,
    },
    controls,
    fit: zoom > 1 ? reset : undefined,
    viewportProps: { ...viewportProps, ...drag },
  };
}
