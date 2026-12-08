import { resourceUrl } from "@/features/resources/reader";
import { ResourceImage } from "@/features/resources/resource-image";
import { cn } from "@/ui/lib/utils";

export function cardFaceMedia(image: string | null | undefined, background?: string | null) {
  return background ? (
    <CardFaceImage background={background} image={image ?? null} className="size-full" />
  ) : (
    image
  );
}

export function CardFaceImage({
  background,
  image,
  className,
}: {
  background: string;
  image: string | null;
  className: string;
}) {
  const backgroundSrc = resourceUrl(background);
  return (
    <span
      aria-hidden="true"
      className={cn("relative inline-grid shrink-0 place-items-center", className)}
    >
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
      <ResourceImage image={image} alt="" variant="thumbnail" className="aspect-auto size-[86%]" />
    </span>
  );
}
