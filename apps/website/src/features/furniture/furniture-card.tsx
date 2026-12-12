import { m } from "@/paraglide/messages.js";
import { CollectionDisplayCard } from "@/features/omnidex/collection-display-card";
import { ResourceImage } from "@/features/resources/resource-image";
import type { FurnitureSet } from "./model.ts";

export function FurnitureSetCard({ set }: { set: FurnitureSet }) {
  return (
    <CollectionDisplayCard
      collection={set}
      cover={
        <ResourceImage image={set.image} alt="" variant="cover" className="aspect-auto size-full" />
      }
      memberCount={set.componentIds?.length ?? null}
      unit={m.furniture_item_unit()}
    />
  );
}
