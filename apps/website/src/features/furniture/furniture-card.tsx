import { CollectionDisplayCard } from "@/features/omnidex/collection-display-card";
import { ResourceImage } from "@/ui/resource-image";
import type { FurnitureSet } from "../omnidex-view.ts";

export function FurnitureSetCard({ set }: { set: FurnitureSet }) {
  return (
    <CollectionDisplayCard
      collection={set}
      cover={
        <ResourceImage
          image={set.image}
          name=""
          fit="cover"
          inset="none"
          background="none"
          className="aspect-auto size-full"
        />
      }
      memberCount={set.componentIds?.length ?? null}
      unit="件家具"
    />
  );
}
