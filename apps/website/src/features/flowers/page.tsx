import { m } from "@/paraglide/messages.js";
import { flowersItem } from "@/features/site-shell/tools-navigation";
import { FlowerBreeding } from "@/features/plants/flower-breeding";
import type { FlowerBreedingSeries } from "@/features/plants/model";
import { ResourceImage } from "@/features/resources/resource-image";
import { ToggleGroup, ToggleGroupItem } from "@/ui/components/toggle-group";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/ui/components/select";
import { PageFrame } from "@/features/wiki-pages/page-frame";
import { PageTabs } from "@/features/wiki-pages/page-tabs";
import { TabsContent } from "@/ui/components/tabs";
import { PageEmpty } from "@/features/wiki-pages/page-states";
import { selectedFlowerSeries } from "./search";
import { flowerLineage, type Flower } from "./lineage";
import { FlowerTree, SourceFlowers } from "./flower-tree";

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
  const lineage = selected && flowerLineage(selected, targetId);
  return (
    <PageFrame title={flowersItem.title}>
      {selected && lineage ? (
        <PageTabs
          label={m.flower_species()}
          view={String(selected.id)}
          onViewChange={(id) => onSelect(Number(id))}
          tabs={series.map(({ id, name, members }) => ({
            value: String(id),
            label: name,
            icon: (
              <ResourceImage
                image={members[0]?.image ?? null}
                alt=""
                variant="sticker"
                className="size-7"
              />
            ),
          }))}
        >
          <TabsContent value={String(selected.id)} className="min-w-0">
            <div className="flex min-w-0 flex-col gap-6">
              <FlowerTargets
                targets={lineage.targets}
                target={lineage.target}
                onChange={(id) => onSelect(selected.id, id)}
              />
              {lineage.tree ? (
                <FlowerTree tree={lineage.tree} key={lineage.target.id} />
              ) : (
                <FlowerBreeding series={[{ ...selected, recipes: lineage.recipes }]} />
              )}
              {lineage.sources.length > 0 && <SourceFlowers flowers={lineage.sources} />}
            </div>
          </TabsContent>
        </PageTabs>
      ) : (
        <PageEmpty title={m.no_breeding_recipes()} />
      )}
    </PageFrame>
  );
}

function FlowerTargets({
  targets,
  target,
  onChange,
}: {
  targets: Flower[];
  target: Flower;
  onChange: (id: number) => void;
}) {
  const label = m.target_flower_color();
  return (
    <div className="flex min-w-0 items-center gap-3 @max-2xl/page:justify-between">
      <h2 className="min-w-0 type-title wrap-anywhere @2xl/page:shrink-0">{label}</h2>
      <ToggleGroup
        aria-label={label}
        value={[String(target.id)]}
        className="min-w-0 flex-wrap @max-2xl/page:hidden"
        onValueChange={([value]) => {
          if (value) onChange(Number(value));
        }}
      >
        {targets.map((flower) => (
          <ToggleGroupItem key={flower.id} value={String(flower.id)}>
            {flower.name}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <Select
        items={targets.map(({ id, name }) => ({ value: id, label: name }))}
        value={target.id}
        onValueChange={(value) => {
          if (value !== null) onChange(value);
        }}
      >
        <SelectTrigger aria-label={label} className="max-w-2/3 min-w-0 @2xl/page:hidden">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            {targets.map(({ id, name }) => (
              <SelectItem key={id} value={id}>
                {name}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
    </div>
  );
}
