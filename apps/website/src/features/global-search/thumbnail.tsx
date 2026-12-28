import { resourceUrl } from "@/features/resources/reader";
import { ResourceImage } from "@/features/resources/resource-image";
import { appArtwork } from "@/features/site-shell/app-artwork";
import { AppIcon } from "@/features/site-shell/app-icon";
import type { SearchTarget } from "./search";

export function SearchThumbnail({ target, image }: { target: SearchTarget; image: string | null }) {
  const photo =
    target.kind === "region" ||
    target.kind === "islet" ||
    target.kind === "vignette" ||
    (target.kind === "seasonSection" && target.search.chapter !== undefined);
  const artwork =
    target.kind === "handbook" || target.kind === "guidePage"
      ? appArtwork("/handbook")
      : target.kind === "shops" || target.kind === "tool" || target.kind === "starseaMap"
        ? appArtwork(target.id)
        : undefined;
  const src = photo && image ? (image.startsWith("/") ? image : resourceUrl(image)) : undefined;
  return (
    <span aria-hidden className="grid size-10 shrink-0 place-items-center">
      {artwork ? (
        <AppIcon artwork={artwork} className="size-8 border" />
      ) : src ? (
        <img
          key={src}
          alt=""
          src={src}
          loading="lazy"
          decoding="async"
          onError={(event) => {
            event.currentTarget.hidden = true;
          }}
          className="h-auto w-full rounded-[4px] ring-1 ring-(--sticker-edge)"
        />
      ) : (
        image && (
          <ResourceImage
            image={image}
            variant="sticker"
            alt=""
            className="size-8"
            fallback={false}
          />
        )
      )}
    </span>
  );
}
