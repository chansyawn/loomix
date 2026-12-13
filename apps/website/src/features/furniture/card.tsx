import { m } from "@/paraglide/messages.js";
import {
  CollectionDisplayCard,
  collectionPresentation,
} from "@/features/omnidex/display/collection-display-card";
import { ResourceImage } from "@/features/resources/resource-image";
import type { FurnitureSet } from "./model.ts";

const coverAspect = 2;
export const furnitureSetPresentation = collectionPresentation(coverAspect);

export function FurnitureSetCard({ set }: { set: FurnitureSet }) {
  return (
    <CollectionDisplayCard
      collection={set}
      aspectRatio={coverAspect}
      cover={
        <ResourceImage image={set.image} alt="" variant="cover" className="aspect-auto size-full" />
      }
      memberCount={set.componentIds?.length ?? null}
      unit={m.furniture_item_unit()}
    />
  );
}
