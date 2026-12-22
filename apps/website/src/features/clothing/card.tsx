import { collectionSubtitle } from "@/features/omnidex/display/display-values";
import { omnidexEntryLocation } from "@/features/omnidex/entry-location";
import { cardBloom } from "@/features/wiki-pages/list-page/card-styles";
import { PortraitCard } from "@/features/wiki-pages/list-page/portrait-card";
import type { ClothingOutfit } from "./model";

export function ClothingOutfitCard({ outfit }: { outfit: ClothingOutfit }) {
  const { name, image, rarity } = outfit;
  return (
    <PortraitCard
      destination={omnidexEntryLocation(outfit)}
      name={name}
      image={image}
      backdrop={<span className={`item-display-base ${cardBloom}`} data-rarity={rarity} />}
      subtitle={collectionSubtitle(outfit)}
    />
  );
}
