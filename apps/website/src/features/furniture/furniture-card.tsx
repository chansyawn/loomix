import { CollectionDisplayCard } from "@/features/omnidex/collection-display-card";
import { RecordImage } from "@/features/omnidex/record-image";
import type { FurnitureItem, FurnitureSet } from "../omnidex-view.ts";
import { ItemDisplayCard } from "@/features/omnidex/item-display-card";

export function FurnitureCard({ item }: { item: FurnitureItem }) {
  return <ItemDisplayCard item={item} subtitle={item.furnitureCategory} />;
}

export function FurnitureSetCard({ set }: { set: FurnitureSet }) {
  return (
    <CollectionDisplayCard
      collection={set}
      cover={
        <RecordImage
          key={set.image}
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
