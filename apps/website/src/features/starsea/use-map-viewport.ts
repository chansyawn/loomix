import { useLayoutEffect, useRef, useState } from "react";
import { useElementScrollRestoration } from "@tanstack/react-router";
import { useReadingState } from "@/features/wiki-pages/detail-page/reading-state";
import { useDragScroll } from "@/ui/hooks/use-drag-scroll";

const maxZoom = 3;
const zoomStep = 0.5;
const clampZoom = (value: number) => Math.min(maxZoom, Math.max(1, value));

type Point = { x: number; y: number };

export function useMapViewport(
  map: { width: number; height: number },
  regionId: number,
  selected: Point | undefined,
) {
  const viewport = useRef<HTMLDivElement>(null);
  const [bounds, setBounds] = useState({ width: 0, height: 0 });
  const id = `starsea-map-${regionId}`;
  const [zoom, setZoom] = useReadingState("starseaZoom", 1, id);
  const restored = useElementScrollRestoration({ id });
  const initialScroll = useRef(restored);
  const previous = useRef(selected);
  const drag = useDragScroll(zoom > 1);
  const anchor = useRef<{ x: number; y: number; left: number; top: number } | null>(null);
  const aspectRatio = map.width / map.height;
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
  }, []);

  function resize(next: number, left?: number, top?: number) {
    const element = viewport.current!;
    if (clampZoom(next) === zoom || !width) return;
    const centerX = left ?? element.clientWidth / 2;
    const centerY = top ?? element.clientHeight / 2;
    const point =
      zoom === 1 && left === undefined && selected
        ? selected
        : {
            x: (element.scrollLeft + centerX - (element.scrollWidth - width) / 2) / width,
            y: (element.scrollTop + centerY - (element.scrollHeight - height) / 2) / height,
          };
    anchor.current = { ...point, left: centerX, top: centerY };
    setZoom(clampZoom(next));
  }

  const previousBounds = useRef(bounds);
  useLayoutEffect(() => {
    const element = viewport.current!;
    if (!width) return;
    const resized = previousBounds.current.width > 0 && previousBounds.current !== bounds;
    previousBounds.current = bounds;
    if (initialScroll.current) {
      const { scrollX, scrollY } = initialScroll.current;
      initialScroll.current = undefined;
      element.scrollTo(scrollX, scrollY);
    }
    if (selected && (selected !== previous.current || resized) && zoom > 1) {
      anchor.current = {
        ...selected,
        left: element.clientWidth / 2,
        top: element.clientHeight / 2,
      };
    }
    previous.current = selected;
    if (!anchor.current) return;
    const { x, y, left, top } = anchor.current;
    element.scrollTo(
      (element.scrollWidth - width) / 2 + x * width - left,
      (element.scrollHeight - height) / 2 + y * height - top,
    );
    anchor.current = null;
  }, [width, height, bounds, selected, zoom]);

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

  return {
    width,
    height,
    zoom,
    chartStyle: { width: `calc(min(100cqw, 100cqh * ${aspectRatio}) * ${zoom})`, aspectRatio },
    controls: {
      zoomIn: zoom < maxZoom ? () => resize(zoom + zoomStep) : undefined,
      zoomOut: zoom > 1 ? () => resize(zoom - zoomStep) : undefined,
      fit: zoom > 1 ? () => resize(1) : undefined,
    },
    viewportProps: {
      ref: viewport,
      "data-scroll-restoration-id": id,
      ...drag,
    },
  };
}
