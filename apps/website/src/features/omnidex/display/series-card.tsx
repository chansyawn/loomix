import { ResourceImage } from "@/features/resources/resource-image";
import type { CardSubtitle } from "@/features/wiki-pages/list-page/card-caption";
import { cardBloom, cardLift } from "@/features/wiki-pages/list-page/card-styles";
import { WideCard } from "@/features/wiki-pages/list-page/wide-card";
import { omnidexEntryLocation } from "../entry-location";
import { seriesCardImages } from "./series-preview";

const center = "bottom-[10%] left-[26%] z-10 h-[94%] w-[48%]";
const left =
  "origin-bottom -rotate-10 motion-safe:group-hover:-translate-x-1 motion-safe:group-focus-visible:-translate-x-1";
const right =
  "origin-bottom rotate-10 motion-safe:group-hover:translate-x-1 motion-safe:group-focus-visible:translate-x-1";
const pair = [
  `bottom-[6%] left-[13%] h-[90%] w-[43%] ${left}`,
  `bottom-[6%] right-[13%] h-[90%] w-[43%] ${right}`,
];
const trio = [
  center,
  `bottom-0 left-[10%] h-[82%] w-[39%] ${left}`,
  `bottom-0 right-[10%] h-[82%] w-[39%] ${right}`,
];

export function SeriesCard({
  series,
  subtitle,
  images,
  tone,
}: {
  series: { id: number; name: string; image: string | null };
  subtitle: CardSubtitle;
  images?: readonly (string | null | undefined)[];
  tone: "blush" | "apricot" | "aqua";
}) {
  const preview = seriesCardImages(series.image, images);
  const positions = preview.length === 2 ? pair : trio;
  return (
    <WideCard destination={omnidexEntryLocation(series)} name={series.name} subtitle={subtitle}>
      <span className={`series-swatch ${cardBloom}`} data-tone={tone} />
      {(preview.length ? preview : [null]).map((image, index) => (
        <ResourceImage
          key={image ?? "missing"}
          image={image}
          alt=""
          variant="card"
          className={`absolute aspect-auto ${positions[index]} ${cardLift}`}
        />
      ))}
    </WideCard>
  );
}
