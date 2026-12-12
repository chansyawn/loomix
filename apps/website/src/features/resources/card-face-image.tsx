import { resourceUrl } from "@/features/resources/reader";
import { ResourceImage } from "@/features/resources/resource-image";
import { cn } from "@/ui/lib/utils";

export type CardFaceData = {
  background: { file: string; width: number; height: number } | null;
  foreground: string | null;
};

export function cardFaceMedia(image: string | null | undefined, face?: CardFaceData) {
  return face ? <CardFaceImage face={face} className="h-full max-w-full" /> : image;
}

export function CardFaceImage({
  face: { background, foreground },
  className,
}: {
  face: CardFaceData;
  className: string;
}) {
  const backgroundSrc = background ? resourceUrl(background.file) : undefined;
  return (
    <span
      aria-hidden="true"
      data-slot="card-face"
      className={cn("relative inline-grid shrink-0 place-items-center overflow-hidden", className)}
      style={{ aspectRatio: background ? `${background.width} / ${background.height}` : "1" }}
    >
      {backgroundSrc && (
        <img
          key={backgroundSrc}
          src={backgroundSrc}
          alt=""
          loading="lazy"
          decoding="async"
          onError={(event) => {
            event.currentTarget.hidden = true;
          }}
          className="absolute size-full object-contain"
        />
      )}
      <ResourceImage
        image={foreground}
        alt=""
        variant="thumbnail"
        className={cn("absolute aspect-auto", background ? "size-[82%]" : "size-full")}
      />
    </span>
  );
}
