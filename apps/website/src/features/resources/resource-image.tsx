import { m } from "@/paraglide/messages.js";
import { cn } from "@/ui/lib/utils";
import { ImageOffIcon } from "lucide-react";
import { useState, type ReactNode } from "react";
import { resourceUrl } from "./reader";

const imageVariants = {
  tile: {
    frame: "@container/tile relative aspect-square overflow-visible",
    image: "object-contain journal-sticker",
  },
  card: {
    frame: "relative aspect-square overflow-visible",
    image: "object-contain journal-sticker",
  },
  sticker: {
    frame: "relative aspect-square overflow-visible",
    image: "object-contain journal-sticker-sm",
  },
  thumbnail: { frame: "relative aspect-square", image: "object-contain" },
  cover: { frame: "relative aspect-square", image: "object-cover" },
  illustration: { frame: "", image: "object-contain" },
} as const;

export function ResourcePhoto({
  image,
  alt,
  eager,
  className,
}: Pick<ResourceImageProps, "image" | "alt" | "eager" | "className">) {
  return (
    <span className="block size-full bg-(--sticker-edge) p-[3px] photo-mask">
      <ResourceImage
        image={image}
        alt={alt}
        variant="cover"
        eager={eager}
        className={cn("aspect-auto size-full bg-muted photo-mask", className)}
      />
    </span>
  );
}

interface ResourceImageProps {
  image: string | null;
  alt: string;
  variant?: keyof typeof imageVariants;
  eager?: boolean;
  className?: string;
  fallback?: ReactNode;
}

export function ResourceImage({ image, ...props }: ResourceImageProps) {
  const src = image ? resourceUrl(image) : undefined;
  return <ImageFrame key={src} src={src} {...props} />;
}

function ImageFrame({
  src,
  alt,
  variant = "tile",
  eager = false,
  className,
  fallback,
}: Omit<ResourceImageProps, "image"> & { src: string | undefined }) {
  const [failed, setFailed] = useState(false);
  const styles = imageVariants[variant];
  const illustration = variant === "illustration";
  const iconOnly = variant !== "tile" && !illustration;
  const fallbackLabel = alt ? m.image_missing_named({ name: alt }) : undefined;
  const Frame = illustration ? "div" : "span";
  return (
    <Frame
      className={cn("flex items-center justify-center overflow-hidden", styles.frame, className)}
    >
      {src && !failed ? (
        <img
          ref={(node) => {
            // 首屏图片可能在 React 接管前已加载失败，此时收不到后续 error 事件。
            if (node?.complete && node.naturalWidth === 0) setFailed(true);
          }}
          src={src}
          alt={alt}
          loading={eager ? "eager" : "lazy"}
          decoding="async"
          onError={() => setFailed(true)}
          className={cn("size-full", styles.image)}
        />
      ) : (
        (fallback ?? (
          <Frame
            role={fallbackLabel ? "img" : undefined}
            aria-label={fallbackLabel}
            aria-hidden={fallbackLabel ? undefined : true}
            className={cn(
              "flex flex-col items-center gap-2 text-center wrap-anywhere text-muted-foreground",
              illustration && "min-h-32 justify-center p-4",
            )}
          >
            <ImageOffIcon
              aria-hidden="true"
              className={cn(iconOnly ? "size-4" : "size-7", "opacity-40")}
            />
            {!iconOnly && (
              <span className="type-caption @max-[8rem]/tile:hidden">{m.image_missing()}</span>
            )}
          </Frame>
        ))
      )}
    </Frame>
  );
}
