import type { CardSubtitle } from "@/features/wiki-pages/list-page/card-caption";
import { WideCard } from "@/features/wiki-pages/list-page/wide-card";
import { omnidexEntryLocation } from "../entry-location";
import { SeriesImage, type SeriesArtwork } from "./series-image";

export function SeriesCard({
  series,
  subtitle,
  images,
  tone,
}: {
  series: { id: number; name: string; image: string | null };
  subtitle: CardSubtitle;
} & SeriesArtwork) {
  return (
    <WideCard destination={omnidexEntryLocation(series)} name={series.name} subtitle={subtitle}>
      <SeriesImage cover={series.image} images={images} tone={tone} />
    </WideCard>
  );
}
