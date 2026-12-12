import { m } from "@/paraglide/messages.js";
import { flowersItem } from "@/features/site-shell/tools-navigation";
import { FlowerBreeding } from "@/features/plants/flower-breeding";
import type { FlowerBreedingSeries } from "@/features/plants/model";
import { Button } from "@/ui/components/button";
import { ToolPage } from "@/features/wiki-pages/tool-page";
import { Empty, EmptyHeader, EmptyTitle } from "@/ui/components/empty";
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
    <ToolPage title={flowersItem.title}>
      {selected ? (
        <div className="flex min-w-0 flex-col gap-4">
          <div role="group" aria-label={m.flower_species()} className="flex flex-wrap gap-2">
            {series.map((group) => (
              <Button
                key={group.id}
                type="button"
                variant={group.id === selected.id ? "default" : "ghost"}
                aria-pressed={group.id === selected.id}
                onClick={() => onSelect(group.id)}
              >
                {group.name}
              </Button>
            ))}
          </div>
          <FlowerBreeding series={[selected]} />
        </div>
      ) : (
        <Empty>
          <EmptyHeader>
            <EmptyTitle>{m.no_breeding_recipes()}</EmptyTitle>
          </EmptyHeader>
        </Empty>
      )}
    </ToolPage>
  );
}
