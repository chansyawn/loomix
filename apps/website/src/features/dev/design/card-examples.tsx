import { ClothingOutfitCard } from "@/features/clothing/card";
import { loadClothing } from "@/features/clothing/data";
import { loadConstruction } from "@/features/construction/data";
import { DecalGroupCard } from "@/features/construction/decal-group-card";
import { DishSeriesCard } from "@/features/dishes/card";
import { loadDishes } from "@/features/dishes/data";
import { loadNeighbors } from "@/features/neighbors/data";
import { NeighborCard, neighborTone } from "@/features/neighbors/neighbor-card";
import { PlantSeriesCard } from "@/features/plants/card";
import { loadPlants } from "@/features/plants/data";
import { loadPlantSeriesPreviews } from "@/features/plants/series-preview";
import { useResource } from "@/features/resources/use-resource";
import { loadVignetteList } from "@/features/vignettes/data";
import { VignetteCard } from "@/features/vignettes/vignette-card";
import { portraitCardPresentation } from "@/features/wiki-pages/list-page/portrait-card";
import { wideCardPresentation } from "@/features/wiki-pages/list-page/wide-card";
import { m } from "@/paraglide/messages.js";
import { Button } from "@/ui/components/button";

async function loadCardExamples() {
  const [plants, previews, dishes, vignettes, construction, neighbors, clothing] =
    await Promise.all([
      loadPlants("series"),
      loadPlantSeriesPreviews(),
      loadDishes("series"),
      loadVignetteList(),
      loadConstruction(),
      loadNeighbors(),
      loadClothing("outfits"),
    ]);
  const series = plants.data.rows.filter(({ id }) => (previews.get(id)?.length ?? 0) >= 3);
  const portraits = neighbors.view.data.neighbors.filter(({ portrait }) => portrait?.image);
  return {
    plants: [
      series.find(({ harvestCounts }) => harvestCounts.length),
      series.find(
        ({ flowerColors, memberCount }) =>
          flowerColors.length && flowerColors.length !== memberCount,
      ),
    ].flatMap((plant) => (plant ? [{ series: plant, images: previews.get(plant.id) }] : [])),
    dish: dishes.data.rows.find(({ preview }) => preview.length >= 3),
    vignette: vignettes.data.find(({ image }) => image),
    decal: construction.data.decalGroups.find(({ image }) => image),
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

export function CardExamples() {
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
          </>
        ) : (
          Array.from({ length: 5 }, (_, index) => (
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
