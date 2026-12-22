import { MissingCell } from "@/features/wiki-pages/list-page/table-columns";
import { omnidexEntryLocation } from "@/features/omnidex/entry-location";
import { GameplayRelationItem } from "@/features/entry-relations/gameplay-relation-item";
import type { StageSeed } from "./model";

export function PlantSeedLinks({ seeds }: { seeds: StageSeed[] }) {
  if (!seeds.length) return <MissingCell />;
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
      {seeds.map((seed) => (
        <GameplayRelationItem
          key={seed.id}
          variant="table-link"
          name={seed.name}
          rarity={seed.rarity}
          media={seed.image}
          destination={omnidexEntryLocation(seed)}
        />
      ))}
    </div>
  );
}
