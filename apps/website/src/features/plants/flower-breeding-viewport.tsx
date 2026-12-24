import { m } from "@/paraglide/messages.js";
import { MoveHorizontalIcon } from "lucide-react";
import { useLayoutEffect, useRef, type ReactNode } from "react";
import { useReadingState } from "@/features/wiki-pages/detail-page/reading-state";
import { ZoomControls } from "@/ui/components/zoom-controls";
import { useDragScroll } from "@/ui/hooks/use-drag-scroll";
import { cn } from "@/ui/lib/utils";
import { flowerBreedingLayout, type BreedingLayout } from "./flower-breeding-layout";
import type { FlowerBreedingSeries } from "./model";

const zoomStep = 0.25;
const minScale = 0.25;
const maxScale = 2;

export function FlowerBreedingViewport({
  id,
  series,
  label,
  children,
}: {
  id: string;
  series: FlowerBreedingSeries;
  label: string;
  children: (layout: BreedingLayout) => ReactNode;
}) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const center = useRef<{ x: number; y: number } | null>(null);
  const [scale, setScale] = useReadingState("zoom", 1, id);
  const layout = flowerBreedingLayout(series);
  const canDrag = scale > 1;
  const drag = useDragScroll(canDrag);

  useLayoutEffect(() => {
    const viewport = viewportRef.current;
    const stage = stageRef.current;
    const point = center.current;
    if (!viewport || !stage || !point) return;
    center.current = null;
    viewport.scrollTo(
      point.x * scale + stage.offsetLeft - viewport.clientWidth / 2,
      point.y * scale + stage.offsetTop - viewport.clientHeight / 2,
    );
  }, [scale]);

  function setZoom(next: number) {
    const viewport = viewportRef.current;
    const stage = stageRef.current;
    if (viewport && stage && next !== scale) {
      center.current = {
        x: (viewport.scrollLeft + viewport.clientWidth / 2 - stage.offsetLeft) / scale,
        y: (viewport.scrollTop + viewport.clientHeight / 2 - stage.offsetTop) / scale,
      };
    }
    setScale(next);
  }

  if (!layout)
    return (
      <p className="col-span-full type-body text-muted-foreground">{m.breeding_graph_error()}</p>
    );
  const width = `min(100cqw, ${layout.width}px)`;
  const height = `calc(${layout.height}px * var(--chart-height-scale))`;
  return (
    <>
      <ZoomControls
        label={m.breeding_graph_controls()}
        className="ms-2"
        autoHide={scale === 1}
        onZoomIn={scale < maxScale ? () => setZoom(scale + zoomStep) : undefined}
        onZoomOut={scale > minScale ? () => setZoom(scale - zoomStep) : undefined}
        fit={{
          label: m.fit_width(),
          icon: <MoveHorizontalIcon aria-hidden />,
          onClick: scale === 1 ? undefined : () => setZoom(1),
        }}
      />
      <div
        {...drag}
        ref={viewportRef}
        data-scroll-restoration-id={id}
        role="region"
        aria-label={label}
        tabIndex={canDrag ? 0 : undefined}
        onDragStart={(event) => {
          if (canDrag) event.preventDefault();
        }}
        className={cn(
          "relative col-span-full min-w-0 overflow-auto overscroll-x-contain card-surface [--chart-height-scale:0.85] focus-visible:control-focus-inset @lg/chart:[--chart-height-scale:1]",
          canDrag &&
            "cursor-grab select-none data-dragging:cursor-grabbing data-dragging:**:cursor-grabbing",
        )}
        style={{ maxHeight: height }}
      >
        <div className="grid w-max min-w-full place-items-center">
          <div
            ref={stageRef}
            className="relative overflow-clip"
            style={{ width: `calc(${width} * ${scale})`, height: `calc(${height} * ${scale})` }}
          >
            <div
              className="absolute top-0 left-0 origin-top-left"
              style={{ width, height, transform: `scale(${scale})` }}
            >
              {children(layout)}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
