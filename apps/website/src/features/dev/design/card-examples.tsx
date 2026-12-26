import { ClothingOutfitCard } from "@/features/clothing/card";
import { loadClothing } from "@/features/clothing/data";
import { loadConstructionPage } from "@/features/construction/data";
import { FruitCard } from "@/features/construction/page";
import { constructionSearch, queryFruits } from "@/features/construction/search";
import { DecalGroupCard } from "@/features/construction/decal-group-card";
import { DishSeriesCard } from "@/features/dishes/card";
import { loadDishes } from "@/features/dishes/data";
import { loadNeighbors } from "@/features/neighbors/data";
import { NeighborCard, neighborTone } from "@/features/neighbors/neighbor-card";
import { ItemDisplayCard } from "@/features/omnidex/display/item-display-card";
import type { RewardItem } from "@/features/entry-relations/reward-data";
import { PlantsCard, PlantSeriesCard } from "@/features/plants/card";
import { loadPlants } from "@/features/plants/data";
import { loadPlantSeriesPreviews } from "@/features/plants/series-preview";
import { useResource } from "@/features/resources/use-resource";
import { loadStarseaList } from "@/features/starsea/data";
import { IsletCard } from "@/features/starsea/islet-card";
import { filterIslets } from "@/features/starsea/query";
import { starseaSearchDefaults } from "@/features/starsea/search";
import { loadVignetteList } from "@/features/vignettes/data";
import { VignetteCard } from "@/features/vignettes/vignette-card";
import { portraitCardPresentation } from "@/features/wiki-pages/list-page/portrait-card";
import { wideCardPresentation } from "@/features/wiki-pages/list-page/wide-card";
import { m } from "@/paraglide/messages.js";
import { Button } from "@/ui/components/button";

async function loadCardExamples() {
  const [plants, previews, dishes, vignettes, construction, neighbors, clothing, stocks, starsea] =
    await Promise.all([
      loadPlants("series"),
      loadPlantSeriesPreviews(),
      loadDishes("series"),
      loadVignetteList(),
      loadConstructionPage("lucaFruits"),
      loadNeighbors(),
      loadClothing("outfits"),
      loadPlants("stocks"),
      loadStarseaList(),
    ]);
  const series = plants.data.rows.filter(({ id }) => (previews.get(id)?.length ?? 0) >= 3);
  const portraits = neighbors.view.data.neighbors.filter(({ portrait }) => portrait?.image);
  const encounters = filterIslets(starsea.data.islets, {
    ...starseaSearchDefaults,
    scope: "encounter",
  }).rows;
  const fruits = queryFruits(
    construction.main.data.lucaFruits,
    constructionSearch.parse({ view: "lucaFruits" }),
    construction.neighbors,
  ).rows;
  return {
    stock: stocks.data.rows.find((item) => item.image && item.harvest?.image),
    seasonalIslet: encounters.find(
      (islet) => islet.themeSeasons.length && islet.neighbors.length === 1,
    ),
    sharedIslet: encounters.find((islet) => islet.neighbors.length > 1),
    plants: [
      series.find(({ harvestCounts }) => harvestCounts.length),
      series.find(
        ({ flowerColors, memberCount }) =>
          flowerColors.length && flowerColors.length !== memberCount,
      ),
    ].flatMap((plant) => (plant ? [{ series: plant, images: previews.get(plant.id) }] : [])),
    dish: dishes.data.rows.find(({ preview }) => preview.length >= 3),
    vignette: vignettes.data.find(({ image }) => image),
    decal: construction.main.data.decalGroups.find(({ image }) => image),
    fruit: fruits.find((item) => item.themeSeasons?.length && item.preview && item.image),
    neighbors: [
      ...new Map(portraits.map((neighbor) => [neighborTone(neighbor), neighbor])).values(),
    ],
    birthdays: neighbors.birthdays,
    outfits: [
      ...new Map(
        clothing.data.outfits.filter(({ image }) => image).map((outfit) => [outfit.rarity, outfit]),
      ).values(),
    ],
  };
}

export function CardExamples({ markedItem }: { markedItem?: RewardItem }) {
  const examples = useResource(loadCardExamples);
  if (examples?.status === "error") return <Button onClick={examples.retry}>{m.reload()}</Button>;
  const data = examples?.status === "ready" ? examples.value : null;
  return (
    <div className="@container space-y-4">
      <div className={wideCardPresentation.grid.className}>
        {data ? (
          <>
            {data.plants.map(({ series, images }) => (
              <PlantSeriesCard key={series.id} series={series} images={images} />
            ))}
            {data.dish && <DishSeriesCard series={data.dish} />}
            {data.vignette && <VignetteCard entry={data.vignette} />}
            {data.decal && <DecalGroupCard group={data.decal} />}
            {data.fruit && <FruitCard fruit={data.fruit} />}
            {data.seasonalIslet && <IsletCard islet={data.seasonalIslet} showRegion={false} />}
            {data.sharedIslet && <IsletCard islet={data.sharedIslet} showRegion={false} />}
          </>
        ) : (
          Array.from({ length: 7 }, (_, index) => (
            <div key={index}>{wideCardPresentation.card}</div>
          ))
        )}
      </div>
      <div className={portraitCardPresentation.grid.className}>
        {data ? (
          <>
            {data.neighbors.map((neighbor) => (
              <NeighborCard
                key={neighbor.id}
                neighbor={neighbor}
                birthday={data.birthdays[neighbor.id]}
              />
            ))}
            {data.outfits.map((outfit) => (
              <ClothingOutfitCard key={outfit.id} outfit={outfit} />
            ))}
            {data.stock && (
              <div className="row-span-3 min-w-0">
                <PlantsCard item={data.stock} showHarvest={false} />
              </div>
            )}
            {markedItem && (
              <div className="row-span-3 min-w-0">
                <ItemDisplayCard item={markedItem} />
              </div>
            )}
          </>
        ) : (
          Array.from({ length: 7 }, (_, index) => (
            <div key={index}>{portraitCardPresentation.card}</div>
          ))
        )}
      </div>
    </div>
  );
}
