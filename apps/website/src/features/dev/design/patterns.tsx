import type { ActivitiesView } from "@loomix/schema/website-resources";
import { GameplayRelationItem } from "@/features/entry-relations/gameplay-relation-item";
import { relationSearchThreshold } from "@/features/entry-relations/model";
import { RewardLink } from "@/features/entry-relations/reward-item";
import { fertilizerGuide } from "@/features/fertilizer/guide";
import { loadFurniture } from "@/features/furniture/data";
import { loadHairDyeingData } from "@/features/hair-dyeing/data";
import { dyeingGuide } from "@/features/hair-dyeing/dyeing-guide";
import { defaultDyeSelection } from "@/features/hair-dyeing/selection";
import { AbilityComparison } from "@/features/handbook/activities/abilities";
import { treeLocation } from "@/features/handbook/activities/gathering/location";
import { GatheringRewards } from "@/features/handbook/activities/gathering/rewards";
import { findAppleTree } from "@/features/handbook/activities/gathering/search";
import { GuideDialog } from "@/features/handbook/guide-dialog";
import { guidePages } from "@/features/handbook/guide-pages";
import { HandbookLink } from "@/features/handbook/handbook-link";
import { prepareNameSearch } from "@/features/name-search/matcher";
import { KeepsakeCost } from "@/features/neighbors/keepsakes";
import { bondGuides, personalGuide } from "@/features/neighbors/guides";
import { loadMiscellaneous } from "@/features/miscellaneous/data";
import {
  ItemDisplayCard,
  itemDisplayPresentation,
} from "@/features/omnidex/display/item-display-card";
import { RarityMarker, rarityNames } from "@/features/omnidex/display/rarity";
import { prepareOmnidexEntry } from "@/features/omnidex/entry-detail/load";
import { omnidexDetailProps } from "@/features/omnidex/entry-detail/page";
import { memberSection } from "@/features/omnidex/entry-detail/relation-fields";
import { itemLocation } from "@/features/omnidex/entry-location";
import type { PlantsTab } from "@/features/plants/data";
import { useResource, type ResourceState } from "@/features/resources/use-resource";
import { readWebsiteView } from "@/features/resources/views";
import { DetailFrame, DetailPageLoading } from "@/features/wiki-pages/detail-page/layout";
import { DetailOverview } from "@/features/wiki-pages/detail-page/overview";
import { m } from "@/paraglide/messages.js";
import { Button } from "@/ui/components/button";
import { Skeleton } from "@/ui/components/skeleton";
import { CardExamples } from "./card-examples";
import { ListExample } from "./list-example";
import { DesignSections } from "./section";
import { loadSeasonExample, type SeasonExample } from "./season-example";
import { KeepsakeExamples, TableExamples } from "./table-examples";

async function loadItemExamples() {
  const [{ data }, plants, activities] = await Promise.all([
    loadMiscellaneous(),
    readWebsiteView<PlantsTab<"items">>("plants/items"),
    readWebsiteView<ActivitiesView>("handbook/activities"),
  ]);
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
  const utility =
    data.utilities.find((item) => item.themeSeasons?.length && item.image) ??
    data.utilities.find((item) => item.image);
  const materials = rows.filter((item) => item !== longest).slice(0, 2);
  const harvest = plants.rows.find((item) => item.harvestCount && item.description);
  const other = plants.rows.find((item) => item.harvestCount === null && item.description);
  return {
    rarities,
    activities,
    rows: [longest, materials[0], utility].filter((item) => item !== undefined),
    relations: [...materials, ...(utility ? [utility] : [])],
    plants: [harvest, other].filter((item) => item !== undefined),
  };
}

function HandbookExamples({ gathering, abilities }: ActivitiesView) {
  const tree = gathering.find(
    (group) => group.activity === "felling" && group.rewards.some((reward) => reward.card),
  );
  const neighbors = abilities
    .filter((neighbor) =>
      neighbor.abilities.some((ability) => personalGuide(neighbor.id, ability.unlockLevel).length),
    )
    .slice(0, 2);
  return (
    <div className="@container grid min-w-0 gap-5">
      {tree?.activity === "felling" && (
        <div className="grid min-w-0 gap-2">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <h3 className="flex min-w-0 items-center gap-1 type-name wrap-anywhere">
              {tree.name}
              <GuideDialog subject={tree.name} pages={[guidePages.felling]} />
            </h3>
            <HandbookLink
              destination={treeLocation(tree.id)}
              label={m.handbook_tree_comparison()}
            />
          </div>
          <GatheringRewards group={tree} explainChance />
        </div>
      )}
      <AbilityComparison neighbors={neighbors} />
    </div>
  );
}

async function loadDyeingExample() {
  const { data } = await loadHairDyeingData();
  const selection = defaultDyeSelection(data);
  return selection && dyeingGuide(data, selection);
}

function GuideExamples({ gathering }: Pick<ActivitiesView, "gathering">) {
  const apple = findAppleTree(gathering);
  const dyeing = useResource(loadDyeingExample);
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-2 type-name">
      {apple && (
        <div className="flex items-center gap-1">
          {apple.name}
          <GuideDialog subject={apple.name} pages={[guidePages.shakingTrees, guidePages.felling]} />
        </div>
      )}
      <div className="flex items-center gap-1">
        {m.bond()}
        <GuideDialog subject={m.bond()} pages={bondGuides([{ level: 7 }, { level: 8 }])} />
      </div>
      <div className="flex items-center gap-1">
        {m.area_load()}
        <GuideDialog subject={m.area_load()} pages={[guidePages.capacity]} />
      </div>
      <div className="flex items-center gap-1">
        {m.dye_guide()}
        {dyeing?.status === "ready" && dyeing.value && (
          <GuideDialog subject={m.dye_guide()} local={dyeing.value} />
        )}
        {dyeing?.status === "error" && <Button onClick={dyeing.retry}>{m.reload()}</Button>}
      </div>
      <div className="flex items-center gap-1">
        {m.fertilizer_guide()}
        <GuideDialog subject={m.fertilizer_guide()} {...fertilizerGuide()} />
      </div>
    </div>
  );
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

function RelationExamples({
  items,
  season,
}: {
  items?: Awaited<ReturnType<typeof loadItemExamples>>["relations"];
  season?: SeasonExample;
}) {
  return (
    <>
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
                    itemId={item.id}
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
      {season && (
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <code className="text-xs text-muted-foreground">RewardLink</code>
          {season.markedItem && <RewardLink item={season.markedItem} layout="inline" />}
          {season.display && <RewardLink {...season.display} layout="inline" />}
          {season.entries[0] && (
            <span className="inline-flex items-center gap-1.5 type-caption">
              {m.first_cost()} <KeepsakeCost {...season.entries[0].cost} />
            </span>
          )}
        </div>
      )}
    </>
  );
}

async function loadMemberExample() {
  const [{ data }] = await Promise.all([loadFurniture(), prepareNameSearch()]);
  for (const set of data.sets) {
    if (!set.componentIds || set.componentIds.length < relationSearchThreshold) continue;
    const { model } = await prepareOmnidexEntry(String(set.id)).request;
    if (model.category !== "furniture" || model.detail.kind !== "set") continue;
    const { items } = model.detail;
    if (items?.some((item) => "inspoCard" in item)) return { name: set.name, items };
  }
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

function exampleFallback(resource: ResourceState<unknown> | undefined, title: string) {
  if (resource?.status === "error") return <Button onClick={resource.retry}>{m.reload()}</Button>;
  if (resource?.status === "ready") return m.list_empty({ title });
  return <Skeleton className="h-52" />;
}

export function Patterns() {
  const examples = useResource(loadItemExamples);
  const season = useResource(loadSeasonExample);
  const members = useResource(loadMemberExample);
  const sample = season?.status === "ready" ? season.value : undefined;
  const group = members?.status === "ready" ? members.value : undefined;
  const data = examples?.status === "ready" ? examples.value : undefined;
  const items = data?.rarities;
  const retry = examples?.status === "error" && (
    <Button onClick={examples.retry}>{m.reload()}</Button>
  );
  return (
    <DesignSections
      contentKey={`${examples?.status}-${season?.status}-${members?.status}`}
      sections={[
        {
          id: "rarity",
          title: m.rarity(),
          content: retry || <ItemExamples examples={items} />,
        },
        {
          id: "relations",
          title: "GameplayRelationItem",
          content: retry || <RelationExamples items={data?.relations} season={sample} />,
        },
        {
          id: "cards",
          title: m.card_view(),
          content: <CardExamples markedItem={sample?.markedItem} />,
        },
        group
          ? memberSection("members", `${m.furniture_sets()} · ${group.name}`, group.items)
          : {
              id: "members",
              title: m.furniture_sets(),
              content: exampleFallback(members, m.furniture_sets()),
            },
        {
          id: "tables",
          title: "Table",
          content: retry || <TableExamples rows={data?.rows} plants={data?.plants} />,
        },
        {
          id: "guide-dialog",
          title: "GuideDialog",
          content: data ? (
            <GuideExamples gathering={data.activities.gathering} />
          ) : (
            exampleFallback(examples, m.game_guide())
          ),
        },
        {
          id: "handbook",
          title: m.nav_handbook(),
          content: data ? (
            <HandbookExamples {...data.activities} />
          ) : (
            exampleFallback(examples, m.nav_handbook())
          ),
        },
        {
          id: "keepsakes",
          title: m.neighbor_keepsakes(),
          content: sample ? (
            <KeepsakeExamples example={sample} />
          ) : (
            exampleFallback(season, m.neighbor_keepsakes())
          ),
        },
        { id: "detail", title: m.detail(), content: <DetailExample /> },
        { id: "list", title: m.plant_items(), content: <ListExample /> },
      ]}
    />
  );
}
