import { CheckIcon } from "lucide-react";
import { ResourcePhoto } from "@/features/resources/resource-image";
import { FilterCount } from "@/features/wiki-pages/list-page/filter-count";
import { m } from "@/paraglide/messages.js";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTitle,
  AccordionTrigger,
} from "@/ui/components/accordion";
import { OverflowText, OverflowTooltip } from "@/ui/components/overflow-text";
import { ScrollableMenu } from "@/ui/components/scrollable-menu";
import { IsletTime } from "./islet-time";
import { IsletIcon } from "./islet-icon";
import { isletSummary } from "./islet-summary";
import styles from "./workspace.module.css";
import type { IsletGroup, IsletResult } from "./query";

function DirectoryEntry({
  islet,
  showRegion,
  active,
  onSelect,
}: {
  islet: IsletResult;
  showRegion: boolean;
  active: boolean;
  onSelect: () => void;
}) {
  return (
    <OverflowTooltip>
      <button
        type="button"
        aria-pressed={active}
        className="control-row flex min-h-16 w-full cursor-pointer items-center gap-2.5 rounded-xl p-2 text-start focus-visible:control-focus-inset"
        onClick={onSelect}
      >
        <span className="grid aspect-video w-19 shrink-0 place-items-center drop-shadow-photo">
          {islet.illustrated || !islet.icon ? (
            <ResourcePhoto image={islet.image} alt="" />
          ) : (
            <IsletIcon image={islet.icon} className="size-8" />
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex min-w-0 items-center gap-1.5 type-name">
            <OverflowText>{islet.name}</OverflowText>
            <IsletTime hour={islet.lockedHour} compact />
          </span>
          <span className="block type-caption text-muted-foreground tabular-nums">
            <OverflowText lines={1}>{isletSummary(islet, showRegion)}</OverflowText>
          </span>
        </span>
        {active && <CheckIcon aria-hidden className="size-4 shrink-0" />}
      </button>
    </OverflowTooltip>
  );
}

export function MapDirectory({
  groups,
  searching,
  regionId,
  selectedId,
  onSelect,
  onRegionChange,
}: {
  groups: IsletGroup[];
  searching: boolean;
  regionId: number;
  selectedId: number;
  onSelect: (region: number, islet: number) => void;
  onRegionChange: (region: number) => void;
}) {
  function entries(visible: IsletGroup[]) {
    return (
      <ScrollableMenu
        label={visible.length === 1 ? visible[0]!.region.name : m.search_islet()}
        activeValue={`${regionId}:${selectedId}`}
        className={`-mx-2 ${styles.directory}`}
      >
        <div className="flex min-w-0 flex-col gap-1">
          {visible.flatMap(({ region, rows }) =>
            rows.map((islet) => (
              <DirectoryEntry
                key={`${region.id}:${islet.id}`}
                islet={islet}
                showRegion={visible.length > 1}
                active={region.id === regionId && islet.id === selectedId}
                onSelect={() => onSelect(region.id, islet.id)}
              />
            )),
          )}
        </div>
      </ScrollableMenu>
    );
  }

  if (searching || groups.length === 1) return entries(groups);
  return (
    <Accordion
      className="min-h-0"
      value={[regionId]}
      onValueChange={([next]: number[]) => {
        if (next !== undefined) onRegionChange(next);
      }}
    >
      {groups.map((group) => (
        <AccordionItem
          key={group.region.id}
          value={group.region.id}
          className="flex shrink-0 flex-col data-open:min-h-0 data-open:shrink"
        >
          <AccordionTrigger aria-disabled={group.region.id === regionId}>
            <AccordionTitle>{group.region.name}</AccordionTitle>
            <FilterCount count={group.rows.length} />
          </AccordionTrigger>
          <AccordionContent contained>{entries([group])}</AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  );
}
