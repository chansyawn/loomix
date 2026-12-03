import { catalogEntryLocation } from "../entry-location";
import { GameplayRelationItem } from "@/features/entry-relations/gameplay-relation-item";
import type { PlantSeed } from "@loomix/schema/website-views/omnidex/plants/model";

export function PlantSeedLinks({ seeds }: { seeds: Pick<PlantSeed, "id" | "name" | "image">[] }) {
  if (!seeds.length) return <span className="text-muted-foreground">未提供</span>;
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
      {seeds.map((seed) => (
        <GameplayRelationItem
          key={seed.id}
          variant="inline"
          name={seed.name}
          media={seed.image}
          destination={catalogEntryLocation(seed)}
        />
      ))}
    </div>
  );
}
