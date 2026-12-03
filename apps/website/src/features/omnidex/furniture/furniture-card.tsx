import { CollectionDisplayCard } from "@/features/omnidex/collection-display-card";
import { ResourceImage } from "@/features/resources/resource-image";
import type { FurnitureSet } from "@loomix/schema/website-views/omnidex/furniture/model";

export function FurnitureSetCard({ set }: { set: FurnitureSet }) {
  return (
    <CollectionDisplayCard
      collection={set}
      cover={
        <ResourceImage
          image={set.image}
          name=""
          variant="cover"
          className="aspect-auto size-full"
        />
      }
      memberCount={set.componentIds?.length ?? null}
      unit="件家具"
    />
  );
}
