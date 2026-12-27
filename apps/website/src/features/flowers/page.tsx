import { m } from "@/paraglide/messages.js";
import { HandbookPopover } from "@/features/handbook/handbook-popover";
import { flowerGuides } from "@/features/plants/guides";
import { FlowerBreedingChart } from "@/features/plants/flower-breeding";
import type { FlowerBreedingSeries } from "@/features/plants/model";
import { flowersItem } from "@/features/site-shell/tools-navigation";
import { PageFrame } from "@/features/wiki-pages/page-frame";
import { PageEmpty } from "@/features/wiki-pages/page-states";
import { selectedFlowerSeries } from "./search";
import { SpeciesPicker } from "./species-picker";

export function FlowersPage({
  series,
  selectedId,
  targetId,
  onSelect,
}: {
  series: FlowerBreedingSeries[];
  selectedId?: number;
  targetId?: number;
  onSelect: (id: number, target?: number) => void;
}) {
  const selected = selectedFlowerSeries(series, selectedId);
  return (
    <PageFrame title={flowersItem.title} mode="fill">
      <HandbookPopover header pages={flowerGuides} />
      {selected ? (
        <div className="grid min-h-0 min-w-0 flex-1 grid-rows-[auto_minmax(0,1fr)] gap-4 pb-4 @3xl/page:grid-cols-[17rem_minmax(0,1fr)] @3xl/page:grid-rows-1 @3xl/page:gap-6">
          <SpeciesPicker series={series} selected={selected} onChange={(id) => onSelect(id)} />
          <FlowerBreedingChart
            tool
            group={selected}
            targetId={targetId}
            onTargetChange={(id) => onSelect(selected.id, id)}
          />
        </div>
      ) : (
        <PageEmpty title={m.no_breeding_recipes()} />
      )}
    </PageFrame>
  );
}
