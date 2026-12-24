import { omnidexEntryLocation } from "@/features/omnidex/entry-location";
import { collectionSubtitle } from "@/features/omnidex/display/display-values";
import { CardPhoto, WideCard } from "@/features/wiki-pages/list-page/wide-card";
import type { FurnitureSet } from "./model";

export function FurnitureSetCard({ set }: { set: FurnitureSet }) {
  return (
    <WideCard
      destination={omnidexEntryLocation(set)}
      name={set.name}
      subtitle={collectionSubtitle(set)}
    >
      <CardPhoto image={set.image} />
    </WideCard>
  );
}
