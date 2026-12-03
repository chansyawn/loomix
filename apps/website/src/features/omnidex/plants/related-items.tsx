import { GameplayRelationItem } from "@/features/entry-relations/gameplay-relation-item";
import { cardFaceMedia } from "@/features/resources/card-face-image";
import { InspoCardFace } from "../inspo-card-face";
import { relatedItemLocation } from "../entry-location";
import type { PlantDrop, PlantDrops } from "@loomix/schema/website-views/omnidex/plants/model";

export function PlantDropsInfo({ drops }: { drops: PlantDrops }) {
  if (!drops.groups.length) return null;
  return (
    <div className="flex flex-col gap-4">
      {drops.groups.map((group) => (
        <div key={group.treeId} className="flex flex-col gap-4">
          {drops.groups.length > 1 && <h3 className="text-sm font-medium">{group.treeName}</h3>}
          {[
            {
              title: "果实产物",
              entries: group.entries.filter((entry) => entry.source === "fruit"),
            },
            {
              title: "砍树掉落",
              entries: group.entries.filter((entry) => entry.source === "felling"),
            },
          ].map(
            ({ title, entries }) =>
              entries.length > 0 && (
                <div key={title} className="flex flex-col gap-3">
                  <h4 className="text-sm text-muted-foreground">{title}</h4>
                  <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,12rem),1fr))] gap-2">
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

function PlantDropItem({ drop: { item, itemId, inspoCard } }: { drop: PlantDrop }) {
  const target = inspoCard?.product ?? item;
  return (
    <GameplayRelationItem
      name={item?.name ?? `未知物品 #${itemId}`}
      destination={target ? relatedItemLocation(target) : undefined}
      media={
        inspoCard ? (
          <InspoCardFace
            {...inspoCard.face}
            productName={inspoCard.product.name}
            className="h-full w-auto"
          />
        ) : (
          cardFaceMedia(item?.image ?? null, item?.cardBackground)
        )
      }
    />
  );
}
