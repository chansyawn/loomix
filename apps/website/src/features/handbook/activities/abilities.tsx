import type { ActivitiesView } from "@loomix/schema/website-resources";
import { GameplayRelationItem } from "@/features/entry-relations/gameplay-relation-item";
import { NeighborAbility } from "@/features/neighbors/ability";
import { ComparisonTable } from "@/features/wiki-pages/comparison-table";
import { m } from "@/paraglide/messages.js";
import { abilityAnchor } from "./model";

export function AbilityComparison({ neighbors }: { neighbors: ActivitiesView["abilities"] }) {
  const rows = neighbors.flatMap((neighbor) =>
    neighbor.abilities.map((ability, index) => ({ neighbor, ability, index })),
  );
  return (
    <ComparisonTable
      label={m.handbook_abilities()}
      align="baseline"
      rows={rows}
      getKey={({ neighbor, index }) => `${neighbor.id}-${index}`}
      identity={{
        label: m.nav_neighbors(),
        paired: true,
        width: "25%",
        render: ({ neighbor, index }) => (
          <div
            data-activity-anchor={index === 0 ? abilityAnchor(neighbor.id) : undefined}
            className="min-w-0 scroll-mt-3"
          >
            <GameplayRelationItem
              layout="inline"
              name={neighbor.name}
              media={neighbor.avatar}
              lines="all"
              destination={{
                to: "/neighbors/$id",
                params: { id: String(neighbor.id) },
                hash: "bond",
              }}
            />
          </div>
        ),
      }}
      columns={[
        {
          label: m.bond(),
          paired: true,
          width: "17%",
          render: ({ ability }) => m.number_level({ level: ability.unlockLevel }),
        },
        {
          label: m.handbook_ability_column(),
          shortLabel: null,
          render: ({ neighbor, ability }) => (
            <NeighborAbility neighborId={neighbor.id} ability={ability} />
          ),
        },
      ]}
    />
  );
}
