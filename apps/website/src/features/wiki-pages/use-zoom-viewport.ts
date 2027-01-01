import { useElementScrollRestoration } from "@tanstack/react-router";
import { useEffectEvent, useLayoutEffect, useRef } from "react";
import { m } from "@/paraglide/messages.js";
import { useReadingState } from "./detail-page/reading-state";

type Point = { x: number; y: number };
type PointerPosition = { clientX: number; clientY: number };
type ZoomAnchor = Point & PointerPosition;

function wheelSteps({ deltaMode, deltaY }: WheelEvent) {
  if (deltaMode === WheelEvent.DOM_DELTA_LINE) return deltaY / 3;
  if (deltaMode === WheelEvent.DOM_DELTA_PAGE) return deltaY;
  return deltaY / 100;
}

function viewportCenter(viewport: HTMLElement) {
  const { left, top } = viewport.getBoundingClientRect();
  return { clientX: left + viewport.clientWidth / 2, clientY: top + viewport.clientHeight / 2 };
}

export function useZoomViewport({
  id,
  min,
  max,
  step,
  initialFocus,
  requireAlt = false,
}: {
  id: string;
  min: number;
  max: number;
  step: number;
  initialFocus?: Point;
  requireAlt?: boolean;
}) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const anchor = useRef<ZoomAnchor | null>(null);
  const restored = useElementScrollRestoration({ id });
  const initialScroll = useRef(restored);
  const [zoom, setZoom] = useReadingState("zoom", 1, id);

  // 用图内相对坐标记录锚点，缩放后按实际位置修正居中留白和滚动偏移。
  function align({ x, y, clientX, clientY }: ZoomAnchor) {
    const stage = stageRef.current!.getBoundingClientRect();
    viewportRef.current!.scrollBy(
      stage.left + stage.width * x - clientX,
      stage.top + stage.height * y - clientY,
    );
  }

  function centerOn(point: Point) {
    align({ ...point, ...viewportCenter(viewportRef.current!) });
  }

  function zoomAt(update: (current: number) => number, pointer?: PointerPosition) {
    const stage = stageRef.current!.getBoundingClientRect();
    if (!stage.width || !stage.height) return;
    const { clientX, clientY } = pointer ?? viewportCenter(viewportRef.current!);
    const point =
      !pointer && zoom === 1 && initialFocus
        ? initialFocus
        : { x: (clientX - stage.left) / stage.width, y: (clientY - stage.top) / stage.height };
    anchor.current = { ...point, clientX, clientY };
    setZoom((current) => Math.min(max, Math.max(min, update(current))));
  }

  function reset() {
    anchor.current = null;
    // 筛选后的图谱从底部开始滚动，滚动原点与图像左上角不同。
    viewportRef.current!.scrollTo(0, 0);
    setZoom(1);
  }

  const handleWheel = useEffectEvent((event: WheelEvent) => {
    if (!event.cancelable || event.ctrlKey || event.metaKey || (requireAlt && !event.altKey))
      return;
    const steps = wheelSteps(event);
    if (!steps || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
    // 独立地图缩到最小时，继续向下滚动可阅读图下内容。详情中的 Alt 缩放仍留在图内。
    if (steps > 0 && zoom === min && !requireAlt) return;
    event.preventDefault();
    zoomAt((current) => current * 1.1 ** -steps, event);
  });

  useLayoutEffect(() => {
    const viewport = viewportRef.current!;
    const saved = initialScroll.current;
    if (saved) viewport.scrollTo(saved.scrollX, saved.scrollY);
    viewport.addEventListener("wheel", handleWheel, { passive: false });
    return () => viewport.removeEventListener("wheel", handleWheel);
  }, []);

  useLayoutEffect(() => {
    if (!anchor.current) return;
    align(anchor.current);
    anchor.current = null;
  }, [zoom]);

  const zoomHint = requireAlt ? m.zoom_alt_wheel() : m.zoom_wheel();
  return {
    zoom,
    zoomAt,
    centerOn,
    reset,
    stageRef,
    viewportProps: {
      ref: viewportRef,
      "data-scroll-restoration-id": id,
      "aria-description": zoomHint,
    },
    controls: {
      zoomHint,
      onZoomIn: zoom < max ? () => zoomAt((current) => current + step) : undefined,
      onZoomOut: zoom > min ? () => zoomAt((current) => current - step) : undefined,
    },
  };
}
