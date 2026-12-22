import { ResourceImage } from "@/features/resources/resource-image";
import { cardBloom, cardLift } from "@/features/wiki-pages/list-page/card-styles";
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

export type SeriesArtwork = {
  images?: readonly (string | null | undefined)[];
  tone: "blush" | "apricot" | "aqua";
};

export function SeriesImage({
  cover,
  images,
  tone,
  alt,
}: SeriesArtwork & { cover: string | null; alt?: string }) {
  const preview = seriesCardImages(cover, images);
  const positions = preview.length === 2 ? pair : trio;
  return (
    <span
      className="absolute inset-0"
      role={alt ? "img" : undefined}
      aria-label={alt}
      aria-hidden={!alt || undefined}
    >
      <span className={`series-swatch ${cardBloom}`} data-tone={tone} />
      {(preview.length ? preview : [null]).map((image, index) => (
        <ResourceImage
          key={image ?? "missing"}
          image={image}
          alt=""
          eager={Boolean(alt)}
          variant="card"
          className={`absolute aspect-auto ${positions[index]} ${cardLift}`}
        />
      ))}
    </span>
  );
}
