import { guidePages } from "@/features/handbook/guide-pages";
import { OmnidexList } from "@/features/omnidex/list";
import { ItemDisplayCard } from "@/features/omnidex/display/item-display-card";
import { omnidexEntryLocation } from "@/features/omnidex/entry-location";
import { SeasonMarked } from "@/features/seasons/marks";
import type { NeighborDirectory } from "@/features/neighbors/data";
import { WideCard } from "@/features/wiki-pages/list-page/wide-card";
import type { ListSearchChange } from "@/features/wiki-pages/list-page/layout";
import type { ConstructionData } from "./data";
import { DecalGroupCard } from "./decal-group-card";
import { FruitArtwork } from "./fruit-artwork";
import {
  columns,
  destination,
  fruitColumns,
  FruitSource,
  presentation,
  type Fruit,
} from "./layout";
import { emptyQuery, queryConstruction, queryFruits, type ConstructionSearch } from "./search";

export function FruitCard({ fruit }: { fruit: Fruit }) {
  return (
    <SeasonMarked layout="photo" itemId={fruit.id} themeSeasons={fruit.themeSeasons}>
      <WideCard
        name={fruit.name}
        destination={omnidexEntryLocation(fruit)}
        subtitle={[fruit.positionName, <FruitSource key="source" fruit={fruit} />]}
      >
        <FruitArtwork fruit={fruit} />
      </WideCard>
    </SeasonMarked>
  );
}

export function ConstructionPage({
  data,
  neighbors,
  search,
  onSearchChange,
}: {
  data: ConstructionData;
  neighbors?: NeighborDirectory;
  search: ConstructionSearch;
  onSearchChange: ListSearchChange<ConstructionSearch>;
}) {
  if (search.view === "lucaFruits")
    return (
      <OmnidexList
        guides={[guidePages.lucaFruit]}
        presentation={presentation(search.view)}
        search={search}
        onSearchChange={onSearchChange}
        emptyQuery={emptyQuery}
        hasEntries={data.lucaFruits.length > 0}
        result={queryFruits(data.lucaFruits, search, neighbors)}
        quickFilter="positions"
        columns={fruitColumns()}
        renderCard={(fruit) => <FruitCard fruit={fruit} />}
      />
    );
  return (
    <OmnidexList
      guides={[guidePages.planetBuilding, guidePages.roads, guidePages.roller, guidePages.capacity]}
      presentation={presentation(search.view)}
      search={search}
      onSearchChange={onSearchChange}
      emptyQuery={emptyQuery}
      hasEntries={data[search.view].length > 0}
      result={queryConstruction(data[search.view], search)}
      columns={columns(search.view)}
      renderCard={(row) =>
        row.view === "roads" ? (
          <ItemDisplayCard item={row} destination={destination(row)} imageSize="compact" />
        ) : (
          <DecalGroupCard group={row} match={row.match} />
        )
      }
    />
  );
}
