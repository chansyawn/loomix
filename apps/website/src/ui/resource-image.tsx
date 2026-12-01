import { cn } from "cn";
import { ImageOffIcon } from "lucide-react";
import { useState } from "react";
import { resourceUrl } from "@/infrastructure/resources";

const insetClass = { none: "", sm: "p-1", lg: "p-5" } as const;

interface ResourceImageProps {
  image: string | null;
  name: string;
  variant?: "tile" | "illustration";
  fit?: "contain" | "cover";
  inset?: "none" | "sm" | "lg";
  background?: "muted" | "none";
  fallback?: "label" | "icon" | "none";
  eager?: boolean;
  className?: string;
}

export function ResourceImage({ image, ...props }: ResourceImageProps) {
  const src = image ? resourceUrl(image) : undefined;
  return <ImageFrame key={src} src={src} {...props} />;
}

function ImageFrame({
  src,
  name,
  variant = "tile",
  fit = "contain",
  inset = variant === "tile" ? "lg" : "none",
  background = variant === "tile" ? "muted" : "none",
  fallback = "label",
  eager = false,
  className,
}: Omit<ResourceImageProps, "image"> & { src: string | undefined }) {
  const [failed, setFailed] = useState(false);
  const showImage = src && !failed;
  if (fallback === "none" && !showImage) return null;
  const illustration = variant === "illustration";
  const Frame = illustration ? "div" : "span";
  return (
    <Frame
      className={cn(
        "flex items-center justify-center overflow-hidden",
        !illustration && "relative aspect-square",
        background === "muted" && "bg-muted",
        className,
      )}
    >
      {showImage ? (
        <img
          src={src}
          alt={name}
          loading={eager ? "eager" : "lazy"}
          decoding="async"
          onError={() => setFailed(true)}
          className={cn(
            "size-full",
            fit === "cover" ? "object-cover" : "object-contain",
            insetClass[inset],
          )}
        />
      ) : (
        <Frame
          role={illustration ? "img" : undefined}
          aria-label={illustration ? `${name}：暂无图片` : undefined}
          className={cn(
            "flex flex-col items-center gap-2 text-muted-foreground",
            illustration && "min-h-32 justify-center p-4",
          )}
        >
          <ImageOffIcon
            aria-hidden="true"
            className={cn(fallback === "icon" ? "size-4" : "size-7", "opacity-40")}
          />
          {fallback === "label" && <span className="text-xs">暂无图片</span>}
        </Frame>
      )}
    </Frame>
  );
}
