import { m } from "@/paraglide/messages.js";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/ui/components/select";
import type { FertilizerData } from "./data";
import { levelOutputCap, levelUnlockedEffects } from "@loomix/game/fertilizer";
import { fertilizerEffectLabels } from "./model";

function levelNote(blend: FertilizerData["blend"], level: number) {
  const unlocked = levelUnlockedEffects(blend, level);
  if (unlocked.length)
    return m.blend_unlock({
      effects: unlocked.map((effect) => fertilizerEffectLabels[effect]).join(m.list_separator()),
    });
  const cap = levelOutputCap(blend, level);
  return cap === undefined ? "" : m.blend_cap({ count: cap });
}

export function FarmingLevel({
  blend,
  level,
  levels,
  onChange,
}: {
  blend: FertilizerData["blend"];
  level: number;
  levels: readonly number[];
  onChange: (level: number) => void;
}) {
  return (
    <div className="flex max-w-full min-w-0 items-center gap-1">
      <span className="min-w-0 type-body wrap-anywhere text-muted-foreground">
        {m.farming_skill()}
      </span>
      <Select
        value={level}
        onValueChange={(next) => {
          if (next !== null) onChange(next);
        }}
      >
        <SelectTrigger aria-label={m.farming_skill()}>
          <SelectValue>{m.number_level({ level })}</SelectValue>
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            {levels.map((entry) => (
              <SelectItem value={entry} key={entry}>
                <span className="flex w-full items-baseline justify-between gap-4">
                  <span className="shrink-0">{m.number_level({ level: entry })}</span>
                  <span className="type-caption wrap-anywhere whitespace-normal text-muted-foreground">
                    {levelNote(blend, entry)}
                  </span>
                </span>
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
    </div>
  );
}
