import { RelatedItemsCell } from "@/features/omnidex/related-items-cell";
import { itemLocation } from "@/features/omnidex/entry-location";
import { rarityNames } from "@/features/omnidex/display/rarity";
import type { PlantsTab } from "@/features/plants/data";
import { useResource } from "@/features/resources/use-resource";
import { readWebsiteView } from "@/features/resources/views";
import { InlineEntryList } from "@/features/wiki-pages/detail-page/entry-list";
import { TextListCell } from "@/features/wiki-pages/list-page/table-columns";
import { m } from "@/paraglide/messages.js";
import { Button } from "@/ui/components/button";
import { OverflowText } from "@/ui/components/overflow-text";
import { Section } from "./section";

async function loadExamples() {
  const { rows, products } = await readWebsiteView<PlantsTab<"seeds">>("plants/seeds");
  let longest = rows[0];
  let seed = rows[0];
  for (const row of rows) {
    if (row.name.length > longest.name.length) longest = row;
    if (row.productIds.length > seed.productIds.length) seed = row;
  }
  const byId = new Map(products.map((item) => [item.id, item]));
  const harvests = rows
    .filter((row) => row.harvestCount !== null)
    .slice(0, 6)
    .map((row) => ({
      key: row.id,
      name: row.name,
      image: row.image,
      rarity: row.rarity,
      note: m.harvest_times({ count: row.harvestCount! }),
      destination: itemLocation(row),
    }));
  return {
    longest,
    seed,
    items: seed?.productIds.map((id) => byId.get(id) ?? { id }) ?? [],
    harvests,
  };
}

export function OverflowExamples() {
  const data = useResource(loadExamples);
  const examples = data?.status === "ready" ? data.value : undefined;
  return (
    <Section title="OverflowText · OverflowList">
      <div className="flex flex-wrap items-start gap-6 text-sm">
        {examples?.longest && (
          <div className="grid w-36 min-w-0 gap-1">
            <div className="w-20 font-heading font-semibold">
              <OverflowText lines={1}>{examples.longest.name}</OverflowText>
            </div>
            {examples.longest.description && (
              <OverflowText>{examples.longest.description}</OverflowText>
            )}
          </div>
        )}
        {examples?.seed && (
          <div className="grid w-72 min-w-0 gap-1">
            <span className="font-heading font-semibold">{examples.seed.name}</span>
            <RelatedItemsCell label={m.related_plants()} items={examples.items} />
          </div>
        )}
        <div className="grid w-24 min-w-0 gap-1">
          <span className="font-heading font-semibold">{m.rarity()}</span>
          <TextListCell label={m.rarity()} values={rarityNames.map((name) => name())} />
        </div>
        {examples && examples.harvests.length > 0 && (
          <div className="grid w-72 min-w-0 gap-1">
            <span className="font-heading font-semibold">{m.label_harvest_count()}</span>
            <InlineEntryList label={m.label_harvest_count()} entries={examples.harvests} />
          </div>
        )}
        {data?.status === "error" && <Button onClick={data.retry}>{m.reload()}</Button>}
      </div>
    </Section>
  );
}
