import { useLayoutEffect, useState } from "react";
import { ArrowUpRightIcon, MinusIcon, PlusIcon, ScanIcon } from "lucide-react";
import { ResourceImage } from "@/features/resources/resource-image";
import { m } from "@/paraglide/messages.js";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@/ui/components/popover";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/ui/components/tooltip";
import { cn } from "@/ui/lib/utils";
import { placeMapLabels } from "./map-layout";
import { IsletPreview } from "./map-preview";
import { useMapViewport } from "./use-map-viewport";
import type { StarseaList, StarseaRegionSummary } from "./view";

type MapProps = {
  data: StarseaList;
  map: NonNullable<StarseaRegionSummary["map"]>;
  region: StarseaRegionSummary;
  matches: Set<number> | null;
  onRegionChange: (id: number) => void;
};

const marker =
  "group absolute grid -translate-1/2 place-items-center rounded-full drop-shadow-[0_2px_2px_#07102c] hover:z-10 focus-within:z-10 has-data-popup-open:z-10 has-data-popup-open:ring-2 has-data-popup-open:ring-[#ffe7ae]";
const position = ({ x, y }: { x: number; y: number }, size: number) => ({
  left: `${x * 100}%`,
  top: `${y * 100}%`,
  width: size,
  height: size,
});

function MapLabel({
  offset,
  name,
  gate,
  hit,
}: {
  offset: ReturnType<typeof placeMapLabels>[number];
  name: string;
  gate?: boolean;
  hit?: boolean;
}) {
  if (!offset) return null;
  return (
    <span
      className={cn(
        "absolute flex w-max -translate-1/2 items-center gap-0.5 rounded-full bg-[#07152c]/65 px-1.5 text-xs/4.5 font-medium text-white",
        gate && "bg-[#092745]/95 text-[#a8edff]",
        hit && "bg-[#ffe7ae] text-[#081c37]",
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
      context.font = `500 ${parseFloat(getComputedStyle(document.documentElement).fontSize) * 0.75}px ${getComputedStyle(document.body).fontFamily}`;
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

export function RegionMap({ data, map, region, matches, onRegionChange }: MapProps) {
  const { width, height, zoom, resize, narrow, viewportProps } = useMapViewport(map);
  const widths = useLabelWidths(data);
  const size = Math.max(24, Math.min(42, width * 0.068));
  const stationSize = size * 1.65;
  const gates = map.gates.map((gate) => {
    const target = data.regions.find(({ id }) => id === gate.targetRegionId)!;
    return {
      ...gate,
      target,
      size: 34,
      priority: 2,
      labelWidth: (widths.get(target.name) ?? 100) + 14,
    };
  });
  const points = map.islets.map((point) => {
    const islet = data.islets.find(({ id }) => id === point.id)!;
    const hit = matches?.has(point.id);
    return {
      ...point,
      islet,
      size,
      labelWidth: widths.get(islet.name) ?? 80,
      hit,
      priority: hit ? 1 : 0,
    };
  });
  const offsets = placeMapLabels(
    [...gates, ...points],
    { ...map.station, size: stationSize },
    width,
    height,
  );
  return (
    <div className="relative mt-2 overflow-hidden rounded-2xl text-[#fff8ea] starsea-sky">
      <div
        {...viewportProps}
        role="region"
        aria-label={region.name}
        tabIndex={0}
        onDragStart={(event) => event.preventDefault()}
        className={cn(
          "relative h-[clamp(360px,60dvh,640px)] touch-pan-x touch-pan-y scrollbar-none overflow-auto overscroll-x-contain select-none focus-visible:outline-2 focus-visible:-outline-offset-2",
          zoom > 1 && "cursor-grab active:cursor-grabbing",
        )}
      >
        {width > 0 && (
          <div
            className={cn(
              "grid min-h-full w-max min-w-full place-items-center",
              narrow ? "px-4 pt-6 pb-16" : "px-14 py-6",
            )}
          >
            <div className="relative" style={{ width, height }}>
              <ResourceImage
                image={map.background}
                alt=""
                variant="illustration"
                eager
                className="pointer-events-none size-full drop-shadow-[0_0_14px_#459cef45]"
              />
              <div
                className={cn(marker, "bg-radial from-[#ffcd66]/30 to-transparent to-70%")}
                style={position(map.station, stationSize)}
              >
                <Popover>
                  <PopoverTrigger
                    aria-label={m.map_station()}
                    title={m.map_station()}
                    className="size-full cursor-pointer"
                  >
                    <ResourceImage
                      image={map.stationIcon}
                      alt=""
                      variant="thumbnail"
                      className="w-full drop-shadow-[0_0_6px_#ffcb6055] motion-safe:transition-transform motion-safe:group-hover:scale-110"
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
                <div key={gate.target.id} className={marker} style={position(gate, gate.size)}>
                  <Tooltip>
                    <TooltipTrigger
                      className="grid size-full cursor-pointer place-items-center"
                      aria-label={m.map_gate({ name: gate.target.name })}
                      onClick={() => onRegionChange(gate.target.id)}
                    >
                      <ResourceImage
                        image={map.gateIcon}
                        alt=""
                        variant="thumbnail"
                        className="size-7 drop-shadow-[0_0_5px_#75daff] motion-safe:transition-transform motion-safe:group-hover:scale-110"
                      />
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
                </div>
              ))}
              {points.map((point, index) => {
                const { islet, hit } = point;
                const offset = offsets[gates.length + index];
                return (
                  <div
                    key={point.id}
                    style={position(point, size + 4)}
                    className={cn(
                      marker,
                      "hover:bg-white/15",
                      hit && "z-5 bg-[#ffe7ae]/20 ring-2 ring-[#ffe7ae]",
                      hit === false &&
                        "opacity-35 focus-within:opacity-100 hover:opacity-100 has-data-popup-open:opacity-100",
                    )}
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
                          className={cn(
                            "w-[88%] motion-safe:transition-transform motion-safe:group-hover:scale-110",
                            islet.icon && "sepia-50",
                          )}
                        />
                        <MapLabel offset={offset} name={islet.name} hit={hit} />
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
      <div
        className={cn(
          "absolute right-3 bottom-3 flex rounded-full bg-[#09162d]/90 p-1 shadow-md ring-1 ring-white/20",
          !narrow && "flex-col",
        )}
      >
        {[
          { id: "in", label: m.zoom_in(), Icon: PlusIcon, next: zoom + 0.5, disabled: zoom >= 3 },
          {
            id: "out",
            label: m.zoom_out(),
            Icon: MinusIcon,
            next: zoom - 0.5,
            disabled: zoom <= 1,
          },
          { id: "fit", label: m.fit_width(), Icon: ScanIcon, next: 1, disabled: zoom === 1 },
        ].map(({ id, label, Icon, next, disabled }) => (
          <button
            key={id}
            type="button"
            className="grid size-9 cursor-pointer place-items-center rounded-full hover:bg-white/15 focus-visible:outline-2 disabled:cursor-default disabled:opacity-35"
            aria-label={label}
            title={label}
            disabled={disabled}
            onClick={() => resize(next)}
          >
            <Icon className="size-4" />
          </button>
        ))}
      </div>
    </div>
  );
}
