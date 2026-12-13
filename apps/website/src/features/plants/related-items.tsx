import { relationGrid } from "@/features/entry-relations/grid";
import { m } from "@/paraglide/messages.js";
import { GameplayRelationItem } from "@/features/entry-relations/gameplay-relation-item";
import { cardFaceMedia } from "@/features/resources/card-face-image";
import { relatedItemLocation } from "@/features/omnidex/entry-location";
import type { PlantDrop, PlantDrops } from "./model";

export function PlantDropsInfo({ drops }: { drops: PlantDrops }) {
  if (!drops.groups.length) return null;
  return (
    <div className="flex flex-col gap-4">
      {drops.groups.map((group) => (
        <div key={group.treeId} className="flex flex-col gap-4">
          {drops.groups.length > 1 && <h3 className="text-sm font-medium">{group.treeName}</h3>}
          {[
            {
              title: m.fruit_yields(),
              entries: group.entries.filter((entry) => entry.source === "fruit"),
            },
            {
              title: m.tree_drops(),
              entries: group.entries.filter((entry) => entry.source === "felling"),
            },
          ].map(
            ({ title, entries }) =>
              entries.length > 0 && (
                <div key={title} className="flex flex-col gap-3">
                  <h4 className="text-sm text-muted-foreground">{title}</h4>
                  <ul className={relationGrid.standard}>
                    {entries.map((entry) => (
                      <li key={`${entry.source}:${entry.itemId}`} className="max-w-full min-w-0">
                        <PlantDropItem drop={entry} />
                      </li>
                    ))}
                  </ul>
                </div>
              ),
          )}
        </div>
      ))}
    </div>
  );
}

function PlantDropItem({ drop: { item } }: { drop: PlantDrop }) {
  return (
    <GameplayRelationItem
      rarity={item?.rarity}
      name={item?.name ?? m.unknown_item()}
      destination={item ? relatedItemLocation(item) : undefined}
      media={cardFaceMedia(item?.image, item?.card?.face)}
    />
  );
}
