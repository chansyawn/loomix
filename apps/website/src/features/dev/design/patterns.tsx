import { GameplayRelationItem } from "@/features/entry-relations/gameplay-relation-item";
import { loadMiscellaneous } from "@/features/miscellaneous/data";
import {
  ItemDisplayCard,
  itemDisplayPresentation,
} from "@/features/omnidex/display/item-display-card";
import { RarityMarker, rarityNames } from "@/features/omnidex/display/rarity";
import { prepareOmnidexEntry } from "@/features/omnidex/entry-detail/load";
import { omnidexDetailProps } from "@/features/omnidex/entry-detail/page";
import { itemLocation } from "@/features/omnidex/entry-location";
import type { PlantsTab } from "@/features/plants/data";
import { useResource } from "@/features/resources/use-resource";
import { readWebsiteView } from "@/features/resources/views";
import { DetailFrame, DetailPageLoading } from "@/features/wiki-pages/detail-page/layout";
import { DetailOverview } from "@/features/wiki-pages/detail-page/overview";
import { m } from "@/paraglide/messages.js";
import { Button } from "@/ui/components/button";
import { Skeleton } from "@/ui/components/skeleton";
import { CardExamples } from "./card-examples";
import { ListExample } from "./list-example";
import { DesignSections } from "./section";
import { TableExamples } from "./table-examples";

async function loadItemExamples() {
  const { data } = await loadMiscellaneous();
  const examples = [
    ...data.items.map((item) => ({ item })),
    ...data.utilities.map((item) => ({ item, imageSize: "compact" as const })),
  ];
  const rarities = rarityNames.map((_, rarity) =>
    examples.find(({ item }) => item.rarity === rarity && item.image),
  );
  const rows = data.items.filter((item) => item.description && item.image);
  const longest = rows.reduce(
    (best, item) => (item.description!.length > best.description!.length ? item : best),
    rows[0],
  );
  return {
    rarities,
    rows: longest ? [longest, ...rows.filter((item) => item !== longest).slice(0, 2)] : [],
  };
}

type RarityExamples = Awaited<ReturnType<typeof loadItemExamples>>["rarities"];

function ItemExamples({ examples }: { examples?: RarityExamples }) {
  const { grid, card } = itemDisplayPresentation({ showSubtitle: false });
  return (
    <div className="@container">
      <div className={grid.className}>
        {rarityNames.map((name, rarity) => {
          const example = examples?.[rarity];
          return (
            <div key={rarity} className="flex min-w-0 flex-col justify-between gap-2">
              <div className="flex items-center justify-center gap-2 type-name wrap-anywhere">
                <span className="flex h-lh type-page">
                  <RarityMarker rarity={rarity} />
                </span>
                {name()}
              </div>
              {example && <ItemDisplayCard {...example} />}
              {!examples && card}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function RelationExamples({ examples }: { examples?: RarityExamples }) {
  const items = examples?.flatMap((example) => (example ? [example.item] : [])).slice(0, 3);
  return (
    <div className="grid gap-4 @2xl/page:grid-cols-3">
      {(["primary", "row", "inline"] as const).map((layout) => (
        <div key={layout} className="flex min-w-0 flex-col gap-2">
          <code className="text-xs text-muted-foreground">{layout}</code>
          <ul className="grid flex-1 auto-rows-fr gap-2">
            {!items && (
              <li>
                <Skeleton className="h-36" />
              </li>
            )}
            {items?.map((item, index) => (
              <li key={item.id} className="flex min-w-0 items-center">
                <GameplayRelationItem
                  layout={layout}
                  name={item.name}
                  media={item.image}
                  rarity={item.rarity}
                  quantity={index === 2 ? 3 : undefined}
                  destination={index === 0 ? undefined : itemLocation(item)}
                />
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

async function loadDetailExample() {
  const { rows } = await readWebsiteView<PlantsTab<"items">>("plants/items");
  const item =
    rows.find((row) => row.image && row.description && row.seeds.length && row.harvestCount) ??
    rows[0];
  return item ? prepareOmnidexEntry(String(item.id)).request : null;
}

function DetailExample() {
  const example = useResource(loadDetailExample);
  if (example?.status === "error") return <Button onClick={example.retry}>{m.reload()}</Button>;
  if (example?.status !== "ready")
    return <DetailPageLoading label={m.loading()} imageAspect="aspect-square" />;
  if (!example.value) return null;
  const detail = omnidexDetailProps(example.value);
  return (
    <DetailFrame image={detail.image} imageAspect={detail.imageAspect} navigation={null}>
      <DetailOverview {...detail} heading="h3" />
    </DetailFrame>
  );
}

export function Patterns() {
  const examples = useResource(loadItemExamples);
  const data = examples?.status === "ready" ? examples.value : undefined;
  const items = data?.rarities;
  const retry = examples?.status === "error" && (
    <Button onClick={examples.retry}>{m.reload()}</Button>
  );
  return (
    <DesignSections
      sections={[
        {
          id: "rarity",
          title: m.rarity(),
          content: retry || <ItemExamples examples={items} />,
        },
        {
          id: "relations",
          title: "GameplayRelationItem",
          content: retry || <RelationExamples examples={items} />,
        },
        { id: "cards", title: m.card_view(), content: <CardExamples /> },
        { id: "tables", title: "Table", content: retry || <TableExamples rows={data?.rows} /> },
        { id: "detail", title: m.detail(), content: <DetailExample /> },
        { id: "list", title: m.plant_items(), content: <ListExample /> },
      ]}
    />
  );
}
