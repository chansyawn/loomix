import { WheatIcon } from "lucide-react";
import { m } from "@/paraglide/messages.js";
import { OverflowText } from "@/ui/components/overflow-text";
import { MissingCell } from "@/features/wiki-pages/list-page/table-columns";
import type { PlantsTab } from "./data";

const flowerSwatches = new Map([
  ["20016", "#de655c"],
  ["20017", "#f1a1bd"],
  ["20020", "#7eaee4"],
  ["20021", "#a382cf"],
  ["20022", "#444047"],
  ["20024", "#fffefa"],
  ["242481332", "#f6cf4e"],
  ["583365340", "#79b668"],
  ["1088018162", "#f79c49"],
  ["1494237850", "#6dd3c1"],
]);

export function HarvestCell({
  harvestCount,
  flowerColors,
}: Pick<PlantsTab<"items">["rows"][number], "harvestCount" | "flowerColors">) {
  if (harvestCount === null && !flowerColors.length) return <MissingCell />;
  return (
    <div className="grid gap-1 wrap-anywhere hyphens-auto whitespace-normal">
      {harvestCount !== null && (
        <span className="flex items-center gap-1.5 tabular-nums">
          <WheatIcon
            aria-hidden="true"
            className="size-4 shrink-0 text-[color-mix(in_srgb,var(--rarity-stellar)_70%,var(--foreground))]"
          />
          <OverflowText lines={flowerColors.length ? 1 : 2}>
            {m.harvest_times({ count: harvestCount })}
          </OverflowText>
        </span>
      )}
      {flowerColors.length > 0 && (
        <span className="flex items-center gap-1.5">
          {flowerColors.every(({ value }) => flowerSwatches.has(value)) && (
            <span aria-hidden="true" className="flex shrink-0 -space-x-0.5">
              {flowerColors.map(({ value }) => (
                <span
                  key={value}
                  className="size-3 rounded-full border"
                  style={{ backgroundColor: flowerSwatches.get(value) }}
                />
              ))}
            </span>
          )}
          <OverflowText lines={harvestCount === null ? 2 : 1}>
            {flowerColors.map(({ label }) => label).join(m.list_separator())}
          </OverflowText>
        </span>
      )}
    </div>
  );
}
