import { m } from "@/paraglide/messages.js";
import { RegionalIsletsLink } from "@/features/starsea/regional-results";
import { timeName } from "@/features/starsea/islet-time";
import { spawnTime } from "@/features/starsea/spawns";
import {
  SpawnComparison,
  SpawnDisclosure,
  SpawnWeightHint,
} from "@/features/starsea/spawn-comparison";
import type { projectItemRelations } from "./item-relations";

type Sources = NonNullable<ReturnType<typeof projectItemRelations>["creatureSpawns"]>;

export function CreatureSpawnSources({
  sources,
  hasIslets,
}: {
  sources: Sources;
  hasIslets: boolean;
}) {
  const rows = sources.flatMap(({ region, category, weights }) =>
    weights.map((weight) => ({ ...weight, region, category })),
  );
  return (
    <div className="grid min-w-0 gap-1">
      <ul className="grid min-w-0 gap-1">
        {sources.map(({ region, category, isletCount, weights }) => {
          const time = spawnTime(weights.length === 1 ? weights[0]!.variant : null);
          return (
            <li
              key={`${region.id}:${category.id}`}
              className="flex min-w-0 flex-wrap items-center justify-between gap-x-4 gap-y-1 type-body wrap-anywhere"
            >
              <span>{[region.name, category.name, timeName(time)].join(" · ")}</span>
              <RegionalIsletsLink
                region={region.id}
                category={category}
                isletCount={isletCount}
                time={time}
              />
            </li>
          );
        })}
      </ul>
      {!hasIslets && (
        <p className="type-caption text-muted-foreground">{m.starsea_region_hint()}</p>
      )}
      <SpawnDisclosure section="starsea-spawns" label={m.starsea_spawn_shares()}>
        <SpawnWeightHint />
        <SpawnComparison
          label={m.islet_region()}
          rows={rows}
          getKey={({ region, category, variant }) => `${region.id}:${category.id}:${variant}`}
          renderName={({ region, category, variant }) => (
            <div className="grid min-w-0 gap-1">
              <span className="type-name">{region.name}</span>
              <span className="type-caption text-muted-foreground">
                {category.name} · {timeName(spawnTime(variant))}
              </span>
            </div>
          )}
        />
      </SpawnDisclosure>
    </div>
  );
}
