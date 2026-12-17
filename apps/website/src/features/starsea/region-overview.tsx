import { useState } from "react";
import { ArrowRightIcon, ChevronDownIcon } from "lucide-react";
import { EntryLink } from "@/features/entry-relations/links";
import { omnidexEntryLocation } from "@/features/omnidex/entry-location";
import { ResourceImage } from "@/features/resources/resource-image";
import { formatCount } from "@/features/wiki-pages/list-page/filter-count";
import { m } from "@/paraglide/messages.js";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@/ui/components/popover";
import { cn } from "@/ui/lib/utils";
import { regionContents, type RegionSection } from "./query";
import type { StarseaList, StarseaRegionSummary } from "./view";

function RelatedIslets({
  contents,
  section,
  id,
}: {
  contents: ReturnType<typeof regionContents>;
  section: RegionSection;
  id: number;
}) {
  return contents.relatedIslets(section, id).map((islet) => (
    <EntryLink
      key={islet.id}
      to="/islets/$id"
      params={{ id: String(islet.id) }}
      className="rounded-md bg-secondary px-2 py-1.5 text-sm wrap-anywhere hover:text-primary"
    >
      {islet.name}
    </EntryLink>
  ));
}

function RegionBanner({
  region,
  adjacent,
  onRegionChange,
}: {
  region: StarseaRegionSummary;
  adjacent: StarseaRegionSummary[];
  onRegionChange: (id: number) => void;
}) {
  return (
    <div className="relative isolate flex min-h-32 flex-col justify-center gap-2 overflow-hidden rounded-2xl bg-[#102548] px-4 py-3 text-white @lg/page:px-6">
      {region.stationImage && (
        <ResourceImage
          image={region.stationImage}
          alt=""
          variant="cover"
          eager
          className="absolute! inset-y-0 inset-e-0 -z-10 h-full w-2/3 max-w-lg mask-l-from-20% mask-l-to-95% opacity-60 @lg/page:opacity-100"
        />
      )}
      <div className="flex flex-wrap items-baseline gap-x-3">
        <h2 className="font-heading text-xl font-semibold wrap-anywhere">{region.name}</h2>
        <span className="text-sm text-white/85">{m.galaxy_name({ name: region.galaxyName })}</span>
      </div>
      {region.unlockTip && <p className="text-sm wrap-anywhere">{region.unlockTip}</p>}
      {adjacent.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-white/80">{m.starsea_adjacent()}</span>
          {adjacent.map(({ id, name }) => (
            <button
              type="button"
              key={id}
              onClick={() => onRegionChange(id)}
              className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-white/15 px-3 py-1.5 wrap-anywhere backdrop-blur-md hover:bg-white/25"
            >
              {name}
              <ArrowRightIcon className="size-3 shrink-0" aria-hidden />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function RegionOverview({
  data,
  region,
  onRegionChange,
  compact,
}: {
  data: StarseaList;
  region?: StarseaRegionSummary;
  onRegionChange: (id: number) => void;
  compact: boolean;
}) {
  const [section, setSection] = useState<RegionSection | null>("neighbors");
  const contents = regionContents(data, region);
  const sections = [
    ["neighbors", m.encounter_neighbors()],
    ["specialties", m.islet_specialty_heading()],
    ["creatures", m.nav_creatures()],
  ] as const;
  const overview = (
    <section className="shrink-0 space-y-2 border-b pb-2">
      {region && (
        <RegionBanner
          region={region}
          adjacent={contents.adjacent}
          onRegionChange={onRegionChange}
        />
      )}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        {sections.map(([key, label]) => (
          <button
            type="button"
            key={key}
            aria-expanded={section === key}
            disabled={!contents[key].length}
            onClick={() => setSection(section === key ? null : key)}
            className="flex cursor-pointer items-center gap-1.5 rounded-sm py-1 text-sm font-medium text-muted-foreground hover:text-primary disabled:opacity-60 aria-expanded:text-primary"
          >
            {label}
            <span className="text-xs tabular-nums">{formatCount(contents[key].length)}</span>
            <ChevronDownIcon
              aria-hidden
              className={cn("size-3.5", section === key && "rotate-180")}
            />
          </button>
        ))}
      </div>
      {section && contents[section].length > 0 && (
        <div className="flex max-h-32 flex-wrap items-start gap-2 overflow-y-auto p-1">
          {contents[section].map((item) => {
            const neighbor = section === "neighbors";
            return (
              <Popover key={`${section}-${item.id}`}>
                <PopoverTrigger
                  aria-label={item.name}
                  title={item.name}
                  className="group flex max-w-24 min-w-10 cursor-pointer flex-col items-center"
                >
                  <ResourceImage
                    image={item.image}
                    alt=""
                    variant="thumbnail"
                    className={cn(
                      "motion-safe:transition-transform motion-safe:group-hover:scale-110",
                      neighbor ? "size-11" : "size-9",
                    )}
                  />
                  {(neighbor || !item.image) && (
                    <span className="text-xs wrap-anywhere group-hover:text-primary">
                      {item.name}
                    </span>
                  )}
                </PopoverTrigger>
                <PopoverContent className="max-h-(--available-height) w-64 max-w-(--available-width) overflow-y-auto">
                  <PopoverTitle>
                    <EntryLink
                      {...(neighbor
                        ? { to: "/neighbors/$id" as const, params: { id: String(item.id) } }
                        : omnidexEntryLocation(item))}
                      className="flex items-center justify-between gap-2 wrap-anywhere hover:text-primary"
                    >
                      {item.name}
                      <ArrowRightIcon aria-hidden className="size-4 shrink-0" />
                    </EntryLink>
                  </PopoverTitle>
                  <RelatedIslets contents={contents} section={section} id={item.id} />
                </PopoverContent>
              </Popover>
            );
          })}
        </div>
      )}
    </section>
  );
  if (!compact) return overview;
  return (
    <details className="group/overview shrink-0">
      <summary className="flex cursor-pointer list-none items-center gap-2 rounded-xl bg-secondary px-4 py-2 text-sm font-medium">
        <span className="min-w-0 wrap-anywhere">{region?.name ?? m.all_starsea()}</span>
        <span className="ms-auto text-xs text-muted-foreground group-open/overview:hidden">
          {m.expand()}
        </span>
        <span className="ms-auto hidden text-xs text-muted-foreground group-open/overview:inline">
          {m.collapse()}
        </span>
        <ChevronDownIcon className="size-4 shrink-0 group-open/overview:rotate-180" aria-hidden />
      </summary>
      <div className="pt-2">{overview}</div>
    </details>
  );
}
