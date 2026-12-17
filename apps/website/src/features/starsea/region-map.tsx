import { useLayoutEffect, useRef, useState } from "react";
import {
  ArrowRightIcon,
  MaximizeIcon,
  MinusIcon,
  PlusIcon,
  ScanIcon,
  TagsIcon,
  XIcon,
} from "lucide-react";
import { EntryLink } from "@/features/entry-relations/links";
import { ResourceImage } from "@/features/resources/resource-image";
import { m } from "@/paraglide/messages.js";
import { Dialog, DialogContent, DialogTitle } from "@/ui/components/dialog";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@/ui/components/popover";
import { cn } from "@/ui/lib/utils";
import { placeMapLabels } from "./map-layout";
import type { StarseaIslet, StarseaList } from "./view";

type MapProps = {
  data: StarseaList;
  map: NonNullable<StarseaList["regions"][number]["map"]>;
  title: string;
  matches: Set<number> | null;
  labels: boolean;
  onLabelsChange: (value: boolean) => void;
  fullscreen: boolean;
  onFullscreenChange: (value: boolean) => void;
  onRegionChange: (id: number) => void;
};

const control =
  "grid size-9 cursor-pointer place-items-center rounded-full hover:bg-white/15 focus-visible:outline-2 disabled:cursor-default disabled:opacity-35 [&_svg]:size-4";
const marker =
  "absolute grid -translate-1/2 place-items-center rounded-full drop-shadow-[0_2px_3px_#07102c]";
const interactive =
  "cursor-pointer hover:z-10 hover:bg-white/15 focus-visible:z-10 focus-visible:outline-2 data-popup-open:z-10 data-popup-open:outline-2";
const caption =
  "absolute w-max -translate-1/2 truncate rounded-full bg-[#081c37]/90 px-1.5 text-xs/4.5 font-medium text-white";
const position = ({ x, y }: { x: number; y: number }) => ({
  left: `${x * 100}%`,
  top: `${y * 100}%`,
});

function IsletPreview({ islet }: { islet: StarseaIslet }) {
  return (
    <PopoverContent className="w-60 max-w-[90vw]">
      {islet.illustrated && (
        <ResourceImage
          image={islet.image}
          alt=""
          variant="cover"
          className="aspect-video rounded-xl"
        />
      )}
      <PopoverTitle className="wrap-anywhere">{islet.name}</PopoverTitle>
      {islet.requiredDistinctVisits && (
        <p className="text-muted-foreground">
          {m.islet_visits({ count: islet.requiredDistinctVisits })}
        </p>
      )}
      <EntryLink
        to="/islets/$id"
        params={{ id: String(islet.id) }}
        className="flex items-center justify-between rounded-lg bg-secondary px-3 py-2 font-medium hover:underline"
      >
        {m.detail()} <ArrowRightIcon aria-hidden className="size-4" />
      </EntryLink>
    </PopoverContent>
  );
}

function MapCanvas({
  data,
  map,
  title,
  matches,
  labels,
  onRegionChange,
  fullscreen,
  onFullscreenChange,
  onLabelsChange,
}: MapProps) {
  const viewport = useRef<HTMLDivElement>(null);
  const [bounds, setBounds] = useState({ width: 0, height: 0 });
  const [zoom, setZoom] = useState(1);
  const center = useRef<{ x: number; y: number } | null>(null);
  useLayoutEffect(() => {
    const element = viewport.current!;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setBounds({ width, height });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const scale =
    Math.max(0, Math.min((bounds.width - 32) / map.width, (bounds.height - 48) / map.height)) *
    zoom;
  const width = map.width * scale;
  const height = map.height * scale;
  const size = Math.max(22, Math.min(42, width * 0.068));
  function resize(next: number) {
    const element = viewport.current!;
    center.current = {
      x: (element.scrollLeft + element.clientWidth / 2) / element.scrollWidth,
      y: (element.scrollTop + element.clientHeight / 2) / element.scrollHeight,
    };
    setZoom(next);
  }
  useLayoutEffect(() => {
    const element = viewport.current!;
    if (!center.current) return;
    element.scrollTo(
      center.current.x * element.scrollWidth - element.clientWidth / 2,
      center.current.y * element.scrollHeight - element.clientHeight / 2,
    );
    center.current = null;
  }, [zoom]);
  const points = map.islets
    .map((point) => {
      const islet = data.islets.find(({ id }) => id === point.id)!;
      return { ...point, islet, name: islet.name };
    })
    .sort(
      (first, second) =>
        Number(matches?.has(second.id) ?? false) - Number(matches?.has(first.id) ?? false),
    );
  const offsets = placeMapLabels(points, [map.station, ...map.gates], width, height, size);
  return (
    <div
      className={cn(
        "flex min-h-0 flex-col overflow-hidden bg-[#0a1935] text-[#fff8ea]",
        fullscreen ? "h-full" : "mt-2 rounded-xl",
      )}
    >
      <div className="flex flex-wrap items-center justify-end gap-1 px-2 py-1">
        <span className="me-auto ps-2 text-xs text-white/75">
          {fullscreen && <strong className="me-3 text-sm text-white">{title}</strong>}
          {m.map_estimate()}
        </span>
        <button
          type="button"
          className={cn(control, labels && "bg-white/15")}
          aria-pressed={labels}
          title={m.name()}
          aria-label={m.name()}
          onClick={() => onLabelsChange(!labels)}
        >
          <TagsIcon />
        </button>
        <button
          type="button"
          className={control}
          disabled={zoom <= 1}
          aria-label={m.zoom_out()}
          title={m.zoom_out()}
          onClick={() => resize(zoom - 0.5)}
        >
          <MinusIcon />
        </button>
        <button
          type="button"
          className={control}
          disabled={zoom === 1}
          aria-label={m.fit_width()}
          title={m.fit_width()}
          onClick={() => resize(1)}
        >
          <ScanIcon />
        </button>
        <button
          type="button"
          className={control}
          disabled={zoom >= 3}
          aria-label={m.zoom_in()}
          title={m.zoom_in()}
          onClick={() => resize(zoom + 0.5)}
        >
          <PlusIcon />
        </button>
        <button
          type="button"
          className={control}
          title={fullscreen ? m.close() : m.map_fullscreen()}
          aria-label={fullscreen ? m.close() : m.map_fullscreen()}
          onClick={() => onFullscreenChange(!fullscreen)}
        >
          {fullscreen ? <XIcon /> : <MaximizeIcon />}
        </button>
      </div>
      <div
        ref={viewport}
        role="region"
        aria-label={title}
        tabIndex={0}
        className={cn(
          "relative overflow-auto overscroll-x-contain focus-visible:outline-2 focus-visible:-outline-offset-2",
          fullscreen ? "flex-1" : "h-[clamp(300px,54dvh,560px)]",
        )}
        style={{
          backgroundImage:
            "radial-gradient(1px 1px at 22px 17px,#ffffffaa,transparent), radial-gradient(1.5px 1.5px at 9px 33px,#96e5ff88,transparent), radial-gradient(ellipse at 15% 95%,#145265,transparent 64%), radial-gradient(ellipse at 90% 0%,#283867,transparent 65%)",
          backgroundSize: "61px 79px, 113px 91px, cover, cover",
        }}
      >
        {width > 0 && (
          <div className="grid min-h-full w-max min-w-full place-items-center px-4 py-6">
            <div className="relative select-none" style={{ width, height }}>
              <ResourceImage
                image={map.background}
                alt=""
                variant="illustration"
                eager
                className="pointer-events-none size-full"
              />
              <span
                className={marker}
                style={{ ...position(map.station), width: size * 1.4 }}
                title={m.map_station()}
              >
                <ResourceImage
                  image={map.stationIcon}
                  alt={m.map_station()}
                  variant="thumbnail"
                  className="w-full"
                />
              </span>
              {map.gates.map((gate) => {
                const target = data.regions.find(({ id }) => id === gate.targetRegionId)!;
                const label = m.map_gate({ name: target.name });
                return (
                  <button
                    key={target.id}
                    type="button"
                    title={label}
                    aria-label={label}
                    className={cn(marker, interactive, "size-10")}
                    style={position(gate)}
                    onClick={() => onRegionChange(target.id)}
                  >
                    <ResourceImage
                      image={map.gateIcon}
                      alt=""
                      variant="thumbnail"
                      className="size-7"
                    />
                    {labels && (
                      <span
                        className={cn(
                          caption,
                          "top-1/2 max-w-32 text-[#ffe7ae]",
                          gate.x > 0.5 ? "right-full translate-x-0" : "left-full translate-x-0",
                        )}
                      >
                        {target.name}
                      </span>
                    )}
                  </button>
                );
              })}
              {points.map(({ islet, ...point }, index) => {
                const hit = matches?.has(point.id);
                const offset =
                  offsets[index] ?? (hit ? { left: 0, top: size / 2 + 11, maxWidth: 142 } : null);
                return (
                  <div
                    key={point.id}
                    className={cn(
                      marker,
                      "focus-within:z-10 hover:z-10 hover:bg-white/15 has-data-popup-open:z-10 has-data-popup-open:outline-2",
                      hit && "z-5 bg-[#ffe7ae]/20 ring-2 ring-[#ffe7ae]",
                      hit === false &&
                        "opacity-35 focus-within:opacity-100 hover:opacity-100 has-data-popup-open:opacity-100",
                    )}
                    style={{ ...position(point), width: size + 4, height: size + 4 }}
                  >
                    <Popover>
                      <PopoverTrigger
                        aria-label={islet.name}
                        title={islet.name}
                        className="grid size-full cursor-pointer place-items-center"
                      >
                        <ResourceImage
                          image={islet.icon ?? islet.image}
                          alt=""
                          variant="thumbnail"
                          className="w-[88%]"
                        />
                        {labels && offset && (
                          <span
                            className={cn(caption, hit && "bg-[#ffe7ae] text-[#081c37]")}
                            style={{
                              left: `calc(50% + ${offset.left}px)`,
                              top: `calc(50% + ${offset.top}px)`,
                              maxWidth: offset.maxWidth,
                            }}
                          >
                            {islet.name}
                          </span>
                        )}
                      </PopoverTrigger>
                      <IsletPreview islet={islet} />
                    </Popover>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export function RegionMap(props: MapProps) {
  return (
    <>
      <MapCanvas {...props} fullscreen={false} />
      <Dialog open={props.fullscreen} onOpenChange={props.onFullscreenChange}>
        <DialogContent showCloseButton={false} className="block h-dvh max-w-none sm:max-w-none">
          <DialogTitle className="sr-only">
            {props.title} · {m.starsea_map()}
          </DialogTitle>
          <div className="absolute inset-0">
            <MapCanvas {...props} />
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
