import { WheatIcon } from "lucide-react";
import { m } from "@/paraglide/messages.js";
import { OverflowList } from "@/ui/components/overflow-list";
import { OverflowText } from "@/ui/components/overflow-text";
import type { Choice } from "@/features/omnidex/filters/filter-types";
import { MissingCell } from "@/features/wiki-pages/list-page/table-columns";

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

function FlowerSwatch({ value }: { value: string }) {
  const color = flowerSwatches.get(value);
  return color ? (
    <span
      aria-hidden="true"
      className="size-3 shrink-0 rounded-full border"
      style={{ backgroundColor: color }}
    />
  ) : null;
}

function FlowerColors({ colors, lines }: { colors: readonly Choice[]; lines: 1 | 2 }) {
  if (colors.length <= 2) {
    return (
      <span className="flex min-w-0 items-center gap-1.5">
        {colors.every(({ value }) => flowerSwatches.has(value)) && (
          <span className="flex shrink-0 -space-x-0.5">
            {colors.map(({ value }) => (
              <FlowerSwatch key={value} value={value} />
            ))}
          </span>
        )}
        <OverflowText lines={lines}>
          {colors.map(({ label }) => label).join(m.list_separator())}
        </OverflowText>
      </span>
    );
  }
  return (
    <OverflowList
      label={m.label_flower_color()}
      items={colors}
      lines={lines}
      layout="wrap"
      getKey={(color) => color.value}
      renderItem={({ value, label }, mode) => (
        <span className="flex min-w-0 items-center gap-1">
          <FlowerSwatch value={value} />
          {mode === "expanded" ? label : <OverflowText lines={1}>{label}</OverflowText>}
        </span>
      )}
    />
  );
}

export function HarvestCell({
  harvestCount,
  flowerColors = [],
}: {
  harvestCount: number | readonly number[] | null;
  flowerColors?: readonly Choice[];
}) {
  const count =
    typeof harvestCount === "number"
      ? harvestCount
      : harvestCount?.join(m.list_separator()) || null;
  if (count === null && !flowerColors.length) return <MissingCell />;
  return (
    <div className="grid grid-cols-1 gap-1 wrap-anywhere hyphens-auto whitespace-normal">
      {count !== null && (
        <span className="flex items-center gap-1.5 tabular-nums">
          <WheatIcon
            aria-hidden="true"
            className="size-4 shrink-0 text-[color-mix(in_srgb,var(--rarity-stellar)_70%,var(--foreground))]"
          />
          <OverflowText lines={flowerColors.length ? 1 : 2}>
            {m.harvest_times({ count })}
          </OverflowText>
        </span>
      )}
      {flowerColors.length > 0 && (
        <FlowerColors colors={flowerColors} lines={count === null ? 2 : 1} />
      )}
    </div>
  );
}
