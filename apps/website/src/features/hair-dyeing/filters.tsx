import { m } from "@/paraglide/messages.js";
import { rarityNames } from "@/features/omnidex/display/rarity";
import { ListChoiceSelect } from "@/features/wiki-pages/list-page/choice-filter";
import { OverflowText, OverflowTooltip } from "@/ui/components/overflow-text";
import { ToggleGroup, ToggleGroupItem } from "@/ui/components/toggle-group";
import { cn } from "@/ui/lib/utils";
import type { HairDyeingData } from "./model";
import { shortColorName } from "./query";
import { ColorSpot } from "./color-spot";

interface FilterProps {
  data: HairDyeingData;
  value: number | null;
  onChange: (id: number | null) => void;
}

export function TargetPalette({ data, value, onChange }: FilterProps) {
  const compact = data.targets.every((group) => shortColorName(group.name).length <= 3);
  return (
    <ToggleGroup
      aria-label={m.target_hair_color()}
      className={cn(
        "grid w-full shrink-0 grid-cols-5 items-start",
        compact && "@lg/tool:grid-cols-10",
      )}
      value={[String(value)]}
      onValueChange={([next]) => {
        if (next) onChange(Number(next));
      }}
    >
      {data.targets.map((group) => (
        <OverflowTooltip key={group.id}>
          <ToggleGroupItem
            value={String(group.id)}
            aria-label={m.lookup_recipes({ name: group.name })}
            className="h-auto min-w-0"
          >
            <span className="-mx-1 flex min-w-0 flex-col items-center gap-1.5 py-2">
              <ColorSpot
                color={group.color}
                className="size-7 outline-offset-2 group-aria-pressed/toggle:outline-2 group-aria-pressed/toggle:outline-foreground"
              />
              <span className="max-w-full type-caption text-balance group-aria-pressed/toggle:font-semibold">
                <OverflowText>{shortColorName(group.name)}</OverflowText>
              </span>
            </span>
          </ToggleGroupItem>
        </OverflowTooltip>
      ))}
    </ToggleGroup>
  );
}

export function TargetFilter({ data, value, onChange }: FilterProps) {
  if (!data.targets.length) return null;
  return (
    <ListChoiceSelect
      label={m.target_hair_color()}
      value={value?.toString() ?? ""}
      onChange={(next) => onChange(next ? Number(next) : null)}
      options={data.targets.map((group) => ({ value: String(group.id), label: group.name }))}
    />
  );
}

export function RarityFilter({ data, value, onChange }: FilterProps) {
  if (!data.rarities.length) return null;
  return (
    <ListChoiceSelect
      label={m.flower_rarity()}
      allLabel={m.any_rarity()}
      value={value?.toString() ?? ""}
      onChange={(next) => onChange(next ? Number(next) : null)}
      options={data.rarities.map((rarity) => ({
        value: String(rarity),
        label: rarityNames[rarity](),
      }))}
    />
  );
}
