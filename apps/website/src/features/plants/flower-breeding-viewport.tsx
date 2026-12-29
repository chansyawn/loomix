import { m } from "@/paraglide/messages.js";
import { MoveHorizontalIcon } from "lucide-react";
import { useLayoutEffect, useState, type ReactNode } from "react";
import { useZoomViewport } from "@/features/wiki-pages/use-zoom-viewport";
import { ZoomControls } from "@/ui/components/zoom-controls";
import { useDragScroll } from "@/ui/hooks/use-drag-scroll";
import { cn } from "@/ui/lib/utils";
import styles from "./flower-breeding.module.css";
import type { BreedingLayout } from "./flower-breeding-layout";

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
  const { viewportProps, stageRef, zoom, controls, reset } = useZoomViewport({
    id,
    min: 0.25,
    max: 2,
    step: 0.25,
    requireAlt: !tool,
  });
  const viewportRef = viewportProps.ref;
  const [canDrag, setCanDrag] = useState(false);
  const drag = useDragScroll(canDrag);

  useLayoutEffect(() => {
    const viewport = viewportRef.current!;
    const stage = stageRef.current!;
    const observer = new ResizeObserver(() => {
      setCanDrag(
        viewport.scrollWidth > viewport.clientWidth ||
          viewport.scrollHeight > viewport.clientHeight,
      );
    });
    observer.observe(viewport);
    observer.observe(stage);
    return () => observer.disconnect();
  }, [viewportRef, stageRef]);

  const width = `min(100cqw, ${layout.width}px)`;
  const height = `calc(${layout.height}px * var(--chart-height-scale))`;
  return (
    <>
      <ZoomControls
        label={m.breeding_graph_controls()}
        className={styles.zoom}
        {...controls}
        fit={{
          label: m.fit_width(),
          icon: <MoveHorizontalIcon aria-hidden />,
          onClick: zoom === 1 && !canDrag ? undefined : reset,
        }}
      />
      <div
        {...drag}
        {...viewportProps}
        role="region"
        aria-label={label}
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
        <div className="@container/viewport grid min-h-full shrink-0">
          <div className="grid w-max min-w-full place-items-center">
            <div
              ref={stageRef}
              className="relative overflow-clip"
              style={{
                width: `calc(${width} * ${zoom})`,
                height: `calc(${height} * ${zoom})`,
                marginInline: `calc((100cqw - ${width}) / 2)`,
              }}
            >
              <div
                className="absolute top-0 left-0 origin-top-left"
                style={{ width, height, transform: `scale(${zoom})` }}
              >
                {children}
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
