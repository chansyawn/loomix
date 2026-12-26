import { useLayoutEffect, useState } from "react";
import { ArrowUpRightIcon, ScanIcon } from "lucide-react";
import { ResourceImage } from "@/features/resources/resource-image";
import { m } from "@/paraglide/messages.js";
import { ZoomControls } from "@/ui/components/zoom-controls";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@/ui/components/popover";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/ui/components/tooltip";
import { cn } from "@/ui/lib/utils";
import { isletTimeName } from "./islet-time";
import { MapArt } from "./map-art";
import styles from "./map.module.css";
import { placeMapLabels } from "./map-layout";
import { useMapViewport } from "./use-map-viewport";
import type { StarseaList, StarseaRegionSummary } from "./view";

type MapProps = {
  data: StarseaList;
  map: NonNullable<StarseaRegionSummary["map"]>;
  region: StarseaRegionSummary;
  selectedId: number;
  availableRegions: ReadonlySet<number>;
  matches: Set<number> | null;
  summary: string;
  onRegionChange: (id: number) => void;
  onSelect: (id: number) => void;
};

const position = ({ x, y }: { x: number; y: number }, size: number | string) => ({
  left: `${x * 100}%`,
  top: `${y * 100}%`,
  width: size,
  aspectRatio: "1",
});

function MapLabel({
  offset,
  name,
  gate,
  active,
}: {
  offset: ReturnType<typeof placeMapLabels>[number];
  name: string;
  gate?: boolean;
  active?: boolean;
}) {
  if (!offset) return null;
  return (
    <span
      className={cn(
        "flex w-max -translate-1/2 items-center gap-0.5 px-1.5 type-caption font-medium",
        styles.label,
        active ? "journal-shape" : "rounded-md",
      )}
      style={{
        left: `calc(50% + ${offset.left}px)`,
        top: `calc(50% + ${offset.top}px)`,
        maxWidth: offset.maxWidth,
      }}
    >
      <span className="truncate">{name}</span>
      {gate && <ArrowUpRightIcon aria-hidden className="size-3 shrink-0" />}
    </span>
  );
}

function useLabelWidths(data: StarseaList) {
  const [widths, setWidths] = useState(new Map<string, number>());
  useLayoutEffect(() => {
    const context = document.createElement("canvas").getContext("2d");
    if (!context) return;
    const measure = () => {
      context.font = `700 ${parseFloat(getComputedStyle(document.documentElement).fontSize) * 0.75}px ${getComputedStyle(document.body).fontFamily}`;
      setWidths(
        new Map(
          [...data.regions, ...data.islets].map(({ name }) => [
            name,
            Math.ceil(context.measureText(name).width) + 14,
          ]),
        ),
      );
    };
    measure();
    document.fonts.addEventListener("loadingdone", measure);
    return () => document.fonts.removeEventListener("loadingdone", measure);
  }, [data]);
  return widths;
}

export function RegionMap({
  data,
  map,
  region,
  selectedId,
  matches,
  summary,
  availableRegions,
  onRegionChange,
  onSelect,
}: MapProps) {
  const selected = map.islets.find(({ id }) => id === selectedId);
  const { width, height, zoom, controls, fit, viewportProps, stageRef, chartStyle } =
    useMapViewport(map, region.id, selected);
  const widths = useLabelWidths(data);
  const size = Math.max(24, Math.min(40, width * 0.072));
  const markerWidth = "clamp(24px, 7.2%, 40px)";
  const stationSize = size * 1.45;
  const gates = map.gates.map((gate) => {
    const target = data.regions.find(({ id }) => id === gate.targetRegionId)!;
    const enabled = availableRegions.has(target.id);
    return {
      ...gate,
      target,
      enabled,
      size: 30,
      priority: 2,
      labelWidth: enabled ? (widths.get(target.name) ?? 100) + 14 : 0,
    };
  });
  const points = map.islets.map((point) => {
    const islet = data.islets.find(({ id }) => id === point.id)!;
    const hit = matches?.has(point.id);
    const active = point.id === selectedId;
    return {
      ...point,
      islet,
      size: size + (active ? 10 : 4),
      labelWidth: widths.get(islet.name) ?? 80,
      hit,
      active,
      priority: active ? 3 : hit ? 1 : 0,
    };
  });
  const offsets = width
    ? placeMapLabels([...gates, ...points], { ...map.station, size: stationSize }, width, height)
    : [];
  const selectedIndex = points.findIndex((point) => point.active);
  const current = points[selectedIndex];
  const label = offsets[gates.length + selectedIndex];
  const caption = !current
    ? m.map_unplaced()
    : width && (!label || label.maxWidth < current.labelWidth)
      ? current.islet.name
      : summary;
  const gateIcon = (
    <ResourceImage image={map.gateIcon} alt="" variant="thumbnail" className="size-7" />
  );
  return (
    <>
      <MapArt />
      <ZoomControls
        label={m.starsea_map()}
        className="me-3 mt-3 self-center"
        {...controls}
        fit={{ label: m.map_fit(), icon: <ScanIcon aria-hidden />, onClick: fit }}
      />
      <div
        {...viewportProps}
        role="region"
        aria-label={region.name}
        tabIndex={0}
        onDragStart={(event) => event.preventDefault()}
        className={cn(
          "@container-size col-span-full min-h-0 touch-pan-x touch-pan-y scrollbar-none overflow-auto overscroll-x-contain p-4 select-none focus-visible:control-focus-inset",
          zoom > 1 && "cursor-grab active:cursor-grabbing",
        )}
      >
        <div className="grid min-h-full w-max min-w-full place-items-center">
          <div ref={stageRef} className="relative min-h-0" style={chartStyle}>
            <ResourceImage
              image={map.background}
              alt=""
              variant="illustration"
              eager
              className={cn("pointer-events-none absolute inset-0 size-full", styles.chart)}
            />
            <div
              style={position(map.station, `calc(${markerWidth} * 1.45)`)}
              className="absolute -translate-1/2 rounded-full"
            >
              <Popover>
                <PopoverTrigger
                  aria-label={m.map_station()}
                  title={m.map_station()}
                  className="grid size-full cursor-pointer place-items-center"
                >
                  <ResourceImage
                    image={map.stationIcon}
                    alt=""
                    variant="thumbnail"
                    className="w-full motion-safe:transition-transform motion-safe:hover:-translate-y-0.5"
                  />
                </PopoverTrigger>
                <PopoverContent className="w-60 max-w-[90vw]">
                  {region.stationImage && (
                    <ResourceImage
                      image={region.stationImage}
                      alt=""
                      variant="cover"
                      className="aspect-video rounded-xl"
                    />
                  )}
                  <PopoverTitle>
                    {region.name} · {m.map_station()}
                  </PopoverTitle>
                </PopoverContent>
              </Popover>
            </div>
            {gates.map((gate, index) => (
              <div
                key={gate.target.id}
                className={styles.marker}
                style={position(gate, gate.size)}
                data-gate=""
                data-inactive={!gate.enabled || undefined}
              >
                {gate.enabled ? (
                  <Tooltip>
                    <TooltipTrigger
                      className="grid size-full place-items-center enabled:cursor-pointer"
                      aria-label={m.map_gate({ name: gate.target.name })}
                      onClick={() => onRegionChange(gate.target.id)}
                    >
                      {gateIcon}
                      <MapLabel gate name={gate.target.name} offset={offsets[index]} />
                    </TooltipTrigger>
                    <TooltipContent>
                      <span className="grid max-w-44 gap-1">
                        {gate.target.stationImage && (
                          <ResourceImage
                            image={gate.target.stationImage}
                            alt=""
                            variant="cover"
                            className="aspect-video w-40 rounded-lg"
                          />
                        )}
                        {m.map_gate({ name: gate.target.name })}
                      </span>
                    </TooltipContent>
                  </Tooltip>
                ) : (
                  gateIcon
                )}
              </div>
            ))}
            {points.map(({ islet, hit, active, ...point }, index) => {
              const offset = offsets[gates.length + index];
              return (
                <button
                  key={islet.id}
                  type="button"
                  aria-label={`${islet.name} · ${isletTimeName(islet.lockedHour)}`}
                  aria-pressed={active}
                  title={`${islet.name} · ${isletTimeName(islet.lockedHour)}`}
                  disabled={hit === false}
                  data-match={hit || undefined}
                  data-photo={!islet.icon || undefined}
                  style={position(point, `calc(${markerWidth} + 4px)`)}
                  className={cn(styles.marker, "focus-visible:control-focus")}
                  onClick={() => onSelect(islet.id)}
                >
                  <ResourceImage
                    image={islet.icon ?? islet.image}
                    alt=""
                    variant="thumbnail"
                    className="w-[88%]"
                  />
                  <MapLabel offset={offset} name={islet.name} active={active} />
                </button>
              );
            })}
          </div>
        </div>
      </div>
      <p className="col-span-full flex min-w-0 items-center gap-1.5 px-5 pb-4 type-caption wrap-anywhere tabular-nums">
        <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-(--sky-mark)" />
        {caption}
      </p>
    </>
  );
}
