import { m } from "@/paraglide/messages.js";
import { cn } from "@/ui/lib/utils";
import { ImageOffIcon } from "lucide-react";
import { useState, type ReactNode } from "react";
import { resourceUrl } from "./reader";

const imageVariants = {
  tile: { frame: "relative aspect-square bg-card", image: "object-contain p-5 journal-sticker" },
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
              "flex flex-col items-center gap-2 text-muted-foreground",
              illustration && "min-h-32 justify-center p-4",
            )}
          >
            <ImageOffIcon
              aria-hidden="true"
              className={cn(iconOnly ? "size-4" : "size-7", "opacity-40")}
            />
            {!iconOnly && <span className="type-caption">{m.image_missing()}</span>}
          </Frame>
        ))
      )}
    </Frame>
  );
}
