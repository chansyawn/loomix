import { m } from "@/paraglide/messages.js";
import { MoveHorizontalIcon, ZoomInIcon, ZoomOutIcon } from "lucide-react";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "@/ui/components/button";
import { useDragScroll } from "@/ui/hooks/use-drag-scroll";
import { cn } from "@/ui/lib/utils";
import { flowerBreedingLayout, type BreedingLayout } from "./flower-breeding-layout";
import type { FlowerBreedingSeries } from "./model";

const zoomStep = 0.25;
const minScale = 0.25;
const maxScale = 2;

export function FlowerBreedingViewport({
  series,
  label,
  children,
}: {
  series: FlowerBreedingSeries;
  label: string;
  children: (layout: BreedingLayout) => ReactNode;
}) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const center = useRef<{ x: number; y: number } | null>(null);
  const [available, setAvailable] = useState(Infinity);
  const [manualScale, setManualScale] = useState<number>();
  const layout = flowerBreedingLayout(series, available);
  const fit = layout ? Math.min(1, available / layout.width) : 1;
  const scale = manualScale ?? fit;
  const canDrag = scale > fit;
  const drag = useDragScroll(canDrag);

  useLayoutEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    const measure = () => {
      const width = viewport.getBoundingClientRect().width;
      if (width > 0) setAvailable(Math.floor(width));
    };
    const observer = new ResizeObserver(measure);
    measure();
    observer.observe(viewport);
    return () => observer.disconnect();
  }, []);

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
    setManualScale(next === fit ? undefined : next);
  }

  function zoomBy(step: number) {
    const next = Math.min(maxScale, Math.max(minScale, scale + step));
    const crossesFit = (next - fit) * (scale - fit) < 0;
    setZoom(crossesFit ? fit : next);
  }

  if (!layout)
    return (
      <p className="col-span-full type-body text-muted-foreground">{m.breeding_graph_error()}</p>
    );
  const { width, height } = layout;
  return (
    <>
      <div
        role="group"
        aria-label={m.breeding_graph_controls()}
        className={cn(
          "ms-2 flex gap-1",
          !layout.small &&
            scale === fit &&
            "group-focus-within/chart:opacity-100 group-hover/chart:opacity-100 [@media(hover:hover)]:opacity-0",
        )}
      >
        <Button
          iconOnly
          size="sm"
          title={m.zoom_in()}
          aria-label={m.zoom_in()}
          disabled={scale >= maxScale}
          onClick={() => zoomBy(zoomStep)}
        >
          <ZoomInIcon aria-hidden="true" />
        </Button>
        <Button
          iconOnly
          size="sm"
          title={m.zoom_out()}
          aria-label={m.zoom_out()}
          disabled={scale <= minScale}
          onClick={() => zoomBy(-zoomStep)}
        >
          <ZoomOutIcon aria-hidden="true" />
        </Button>
        <Button
          iconOnly
          size="sm"
          title={m.fit_width()}
          aria-label={m.fit_width()}
          disabled={scale === fit}
          onClick={() => setZoom(fit)}
        >
          <MoveHorizontalIcon aria-hidden="true" />
        </Button>
      </div>
      <div
        {...drag}
        ref={viewportRef}
        role="region"
        aria-label={label}
        tabIndex={canDrag ? 0 : undefined}
        onDragStart={(event) => {
          if (canDrag) event.preventDefault();
        }}
        className={cn(
          "relative col-span-full min-w-0 overflow-auto overscroll-x-contain card-surface focus-visible:control-focus-inset",
          canDrag &&
            "cursor-grab select-none data-dragging:cursor-grabbing data-dragging:**:cursor-grabbing",
        )}
        style={{ height: Math.ceil(height * Math.min(scale, fit)) }}
      >
        <div className="grid min-h-full w-max min-w-full place-items-center">
          <div
            ref={stageRef}
            className="relative overflow-clip"
            style={{ width: width * scale, height: height * scale }}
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
