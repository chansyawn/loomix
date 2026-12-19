import { resourceUrl } from "@/features/resources/reader";
import { ResourceImage } from "@/features/resources/resource-image";
import { appArtwork } from "@/features/site-shell/app-artwork";
import type { SearchTarget } from "./search";

function artwork(target: SearchTarget, image: string | null) {
  if (target.kind === "tool") return appArtwork(target.id);
  if (!image) return;
  return image.startsWith("/") ? image : resourceUrl(image);
}

export function SearchThumbnail({ target, image }: { target: SearchTarget; image: string | null }) {
  const photo = target.kind === "region" || target.kind === "islet" || target.kind === "vignette";
  const src = photo || target.kind === "tool" ? artwork(target, image) : undefined;
  return (
    <span aria-hidden className="grid size-10 shrink-0 place-items-center">
      {src ? (
        <img
          key={src}
          alt=""
          src={src}
          loading="lazy"
          decoding="async"
          onError={(event) => {
            event.currentTarget.hidden = true;
          }}
          className={
            photo
              ? "h-auto w-full rounded-[4px] ring-1 ring-(--sticker-edge)"
              : "size-8 rounded-[31%] ring-1 ring-(--sticker-edge)"
          }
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
