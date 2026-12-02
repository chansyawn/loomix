import { catalogEntryLocation } from "../omnidex/entry-location";
import { GameplayRelationItem } from "@/features/omnidex/gameplay-relation-item";
import type { PlantSeed } from "./model";

export function PlantSeedLinks({ seeds }: { seeds: PlantSeed[] }) {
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
