import { resourceUrl } from "@/features/resources/reader";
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
  return (
    <span
      aria-hidden="true"
      className={cn("relative inline-grid shrink-0 place-items-center", className)}
    >
      <img src={resourceUrl(background)} alt="" className="absolute size-full object-contain" />
      {image && (
        <img src={resourceUrl(image)} alt="" className="relative size-[86%] object-contain" />
      )}
    </span>
  );
}
