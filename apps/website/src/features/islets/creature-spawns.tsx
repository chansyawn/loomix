import { Fragment } from "react";
import { m } from "@/paraglide/messages.js";
import { GameplayRelationItem } from "@/features/entry-relations/gameplay-relation-item";
import { EntryLink } from "@/features/entry-relations/links";
import { relatedItemLocation, vignetteRequirementsAnchor } from "@/features/omnidex/entry-location";
import {
  SpawnComparison,
  SpawnDisclosure,
  SpawnWeightHint,
} from "@/features/starsea/spawn-comparison";
import type { IsletDetail } from "@/features/starsea/view";

type Creature = NonNullable<IsletDetail["creatures"]>[number];

export function IsletCreature({ item, islet }: { item: Creature; islet: IsletDetail }) {
  const vignettes = new Map(
    islet.resources.flatMap(({ groups }) =>
      groups.flatMap(({ candidates }) => {
        const vignette = candidates.find(({ itemId }) => itemId === item.id)?.vignette;
        return vignette ? [[vignette.id, vignette] as const] : [];
      }),
    ),
  );
  return (
    <div className="grid min-w-0 gap-0.5">
      <GameplayRelationItem
        itemId={item.id}
        name={item.name}
        note={m.islet_count({ count: item.explorationCount })}
        rarity={item.rarity}
        media={item.image}
        destination={relatedItemLocation(item)}
      />
      {Array.from(vignettes.values(), (vignette) => (
        <EntryLink
          key={vignette.id}
          to="/vignettes/$id"
          params={{ id: String(vignette.id) }}
          hash={vignetteRequirementsAnchor}
          className="ms-2 w-fit inline-link type-caption wrap-anywhere"
        >
          {m.with_detail({ label: m.starsea_vignette(), detail: vignette.name })}
        </EntryLink>
      ))}
    </div>
  );
}

export function IsletSpawnWeights({ islet }: { islet: IsletDetail }) {
  const regions = islet.resources.filter(({ groups }) => groups.length);
  if (!regions.length) return null;
  const listed = new Map(islet.creatures?.map((item) => [item.id, item]));
  const others = new Map(islet.regionalCreatures.map((item) => [item.id, item]));
  return (
    <SpawnDisclosure section="creatures" label={m.starsea_regional_weights()}>
      <SpawnWeightHint />
      {regions.map(({ id, name, groups }) => (
        <Fragment key={id}>
          {regions.length > 1 && <h3 className="type-title">{name}</h3>}
          {groups.map(({ tagId, candidates }) => {
            const rows = candidates.map((candidate) => {
              const item = listed.get(candidate.itemId) ?? others.get(candidate.itemId)!;
              return { ...candidate, item };
            });
            const label = rows[0]!.item.group.label;
            return (
              <div key={tagId} className="grid min-w-0 gap-1">
                {groups.length > 1 && <h3 className="type-name @xl:hidden">{label}</h3>}
                <SpawnComparison
                  label={label}
                  rows={rows}
                  getKey={({ item }) => item.id}
                  renderName={({ item }) => (
                    <GameplayRelationItem
                      layout="primary"
                      lines="all"
                      itemId={item.id}
                      name={item.name}
                      note={listed.has(item.id) ? undefined : m.starsea_region_only()}
                      rarity={item.rarity}
                      media={item.image}
                      destination={relatedItemLocation(item)}
                    />
                  )}
                />
              </div>
            );
          })}
        </Fragment>
      ))}
    </SpawnDisclosure>
  );
}
