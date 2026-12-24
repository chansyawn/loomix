import { m } from "@/paraglide/messages.js";
import { useElementScrollRestoration } from "@tanstack/react-router";
import { MoveHorizontalIcon } from "lucide-react";
import { useEffectEvent, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useReadingState } from "@/features/wiki-pages/detail-page/reading-state";
import { ZoomControls } from "@/ui/components/zoom-controls";
import { useDragScroll } from "@/ui/hooks/use-drag-scroll";
import { cn } from "@/ui/lib/utils";
import type { BreedingLayout } from "./flower-breeding-layout";

const zoomStep = 0.25;
const minScale = 0.25;
const maxScale = 2;

type ZoomAnchor = { x: number; y: number; left: number; top: number };

function wheelSteps({ deltaMode, deltaY }: WheelEvent) {
  if (deltaMode === WheelEvent.DOM_DELTA_LINE) return deltaY / 3;
  if (deltaMode === WheelEvent.DOM_DELTA_PAGE) return deltaY;
  return deltaY / 100;
}

export function FlowerBreedingViewport({
  id,
  layout,
  tool,
  targetId,
  label,
  children,
}: {
  id: string;
  layout: BreedingLayout;
  tool: boolean;
  targetId?: number;
  label: string;
  children: ReactNode;
}) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const anchor = useRef<ZoomAnchor | null>(null);
  const restored = useElementScrollRestoration({ id });
  const initialScroll = useRef(restored);
  const [scale, setScale] = useReadingState("zoom", 1, id);
  const [canDrag, setCanDrag] = useState(false);
  const drag = useDragScroll(canDrag);

  function zoom(update: (value: number) => number, pointer?: WheelEvent) {
    const viewport = viewportRef.current!;
    const stage = stageRef.current!;
    const bounds = viewport.getBoundingClientRect();
    const left = pointer ? pointer.clientX - bounds.left : viewport.clientWidth / 2;
    const top = pointer ? pointer.clientY - bounds.top : viewport.clientHeight / 2;
    anchor.current = {
      x: (viewport.scrollLeft + left - stage.offsetLeft) / scale,
      y: (viewport.scrollTop + top - stage.offsetTop) / scale,
      left,
      top,
    };
    setScale((current) => Math.min(maxScale, Math.max(minScale, update(current))));
  }

  function fitWidth() {
    if (scale === 1) {
      viewportRef.current!.scrollTo(0, stageRef.current!.offsetTop);
      return;
    }
    anchor.current = { x: 0, y: 0, left: 0, top: 0 };
    setScale(1);
  }

  const handleWheel = useEffectEvent((event: WheelEvent) => {
    if (!event.cancelable || event.ctrlKey || event.metaKey || (!tool && !event.altKey)) return;
    const steps = wheelSteps(event);
    if (!steps || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
    event.preventDefault();
    zoom((current) => current * 1.1 ** -steps, event);
  });

  useLayoutEffect(() => {
    const viewport = viewportRef.current!;
    const stage = stageRef.current!;
    const saved = initialScroll.current;
    if (saved) viewport.scrollTo(saved.scrollX, saved.scrollY);

    const observer = new ResizeObserver(() => {
      setCanDrag(
        viewport.scrollWidth > viewport.clientWidth ||
          viewport.scrollHeight > viewport.clientHeight,
      );
    });
    observer.observe(viewport);
    observer.observe(stage);
    viewport.addEventListener("wheel", handleWheel, { passive: false });
    return () => {
      observer.disconnect();
      viewport.removeEventListener("wheel", handleWheel);
    };
  }, []);

  useLayoutEffect(() => {
    const point = anchor.current;
    if (!point) return;
    anchor.current = null;
    const stage = stageRef.current!;
    viewportRef.current!.scrollTo(
      point.x * scale + stage.offsetLeft - point.left,
      point.y * scale + stage.offsetTop - point.top,
    );
  }, [scale]);

  const width = `min(100cqw, ${layout.width}px)`;
  const height = `calc(${layout.height}px * var(--chart-height-scale))`;
  const wheelHint = tool ? m.breeding_wheel_zoom() : m.breeding_alt_wheel_zoom();
  return (
    <>
      <ZoomControls
        label={m.breeding_graph_controls()}
        className="ms-2"
        autoHide={scale === 1}
        zoomHint={wheelHint}
        onZoomIn={scale < maxScale ? () => zoom((value) => value + zoomStep) : undefined}
        onZoomOut={scale > minScale ? () => zoom((value) => value - zoomStep) : undefined}
        fit={{
          label: m.fit_width(),
          icon: <MoveHorizontalIcon aria-hidden />,
          onClick: scale === 1 && !canDrag ? undefined : fitWidth,
        }}
      />
      <div
        {...drag}
        ref={viewportRef}
        data-scroll-restoration-id={id}
        role="region"
        aria-label={label}
        aria-description={wheelHint}
        tabIndex={canDrag ? 0 : undefined}
        onDragStart={(event) => {
          if (canDrag) event.preventDefault();
        }}
        className={cn(
          "relative col-span-full min-h-0 min-w-0 self-start overflow-auto overscroll-x-contain card-surface [--chart-height-scale:0.85] focus-visible:control-focus-inset @lg/chart:[--chart-height-scale:1]",
          // 详情页普通滚轮用于阅读正文，触摸和键盘聚焦时保留图谱的原生滚动。
          tool ? "max-h-full" : "not-any-pointer-coarse:not-focus-visible:overflow-y-hidden",
          // 筛选后的最后一代是目标花色，从底部开始滚动让首屏直接显示它和亲本。
          tool && targetId !== undefined && "flex flex-col-reverse",
          canDrag &&
            "cursor-grab select-none data-dragging:cursor-grabbing data-dragging:**:cursor-grabbing",
        )}
        style={{ height }}
      >
        <div className="@container/viewport grid min-h-full shrink-0 place-items-center">
          <div
            ref={stageRef}
            className="relative overflow-clip"
            style={{ width: `calc(${width} * ${scale})`, height: `calc(${height} * ${scale})` }}
          >
            <div
              className="absolute top-0 left-0 origin-top-left"
              style={{ width, height, transform: `scale(${scale})` }}
            >
              {children}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
