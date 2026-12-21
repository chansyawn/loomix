import { m } from "@/paraglide/messages.js";
import { flowersItem } from "@/features/site-shell/tools-navigation";
import { FlowerBreeding } from "@/features/plants/flower-breeding";
import type { FlowerBreedingSeries } from "@/features/plants/model";
import { ToggleGroup, ToggleGroupItem } from "@/ui/components/toggle-group";
import { PageFrame } from "@/features/wiki-pages/page-frame";
import { PageEmpty } from "@/features/wiki-pages/page-states";
import { selectedFlowerSeries } from "./search";

export function FlowersPage({
  series,
  selectedId,
  onSelect,
}: {
  series: FlowerBreedingSeries[];
  selectedId?: number;
  onSelect: (id: number) => void;
}) {
  const selected = selectedFlowerSeries(series, selectedId);
  return (
    <PageFrame title={flowersItem.title}>
      {selected ? (
        <div className="flex min-w-0 flex-col gap-4">
          <ToggleGroup
            aria-label={m.flower_species()}
            className="-mx-2 max-w-[calc(100%+1rem)] flex-wrap"
            value={[String(selected.id)]}
            onValueChange={([value]) => {
              if (value) onSelect(Number(value));
            }}
          >
            {series.map((group) => (
              <ToggleGroupItem key={group.id} value={String(group.id)}>
                {group.name}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          <FlowerBreeding series={[selected]} />
        </div>
      ) : (
        <PageEmpty title={m.no_breeding_recipes()} />
      )}
    </PageFrame>
  );
}
