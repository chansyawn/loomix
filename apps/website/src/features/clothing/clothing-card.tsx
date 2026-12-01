import { catalogEntryLocation } from "@/features/omnidex/entry-location";
import type { ClothingOutfit } from "../omnidex-view";
import { Link } from "@tanstack/react-router";
import { RecordListCard } from "@/features/omnidex/record-list-card";
import { RecordImage } from "@/features/omnidex/record-image";
import { useOmnidexOrigin } from "@/features/omnidex/navigation";

export function ClothingOutfitCard({ outfit }: { outfit: ClothingOutfit }) {
  const origin = useOmnidexOrigin();
  return (
    <RecordListCard
      name={outfit.name}
      quality={outfit.quality}
      image={<RecordImage key={outfit.image} image={outfit.image} name={outfit.name} />}
      titleLink={
        <Link {...catalogEntryLocation(outfit)} state={{ omnidexOrigin: origin }}>
          {outfit.name}
        </Link>
      }
      tags={outfit.componentIds === null ? null : `${outfit.componentIds.length} 件服装`}
    />
  );
}
