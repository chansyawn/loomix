import { m } from "@/paraglide/messages.js";
import { EntryLink } from "@/features/entry-relations/links";
import { SpawnComparison, SpawnWeightHint, variantName } from "@/features/starsea/spawn-comparison";
import type { projectItemRelations } from "./item-relations";

type Sources = NonNullable<ReturnType<typeof projectItemRelations>["creatureSpawns"]>;

export function CreatureSpawnSources({ sources }: { sources: Sources }) {
  return (
    <div className="grid min-w-0 gap-3">
      <SpawnWeightHint />
      <SpawnComparison
        label={m.islet_region()}
        rows={sources}
        getKey={({ region, tagId, variant }) => `${region.id}:${tagId}:${variant}`}
        renderName={({ region, tagId, variant }) => (
          <div className="grid min-w-0 gap-1">
            <EntryLink
              to="/starsea"
              search={{ region: region.id, resource: tagId }}
              className="w-fit inline-link"
            >
              {region.name}
            </EntryLink>
            <span className="type-caption text-muted-foreground">{variantName(variant)}</span>
          </div>
        )}
      />
    </div>
  );
}
