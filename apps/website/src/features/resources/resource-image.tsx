import { cn } from "cn";
import { ImageOffIcon } from "lucide-react";
import { useState } from "react";
import { resourceUrl } from "@/features/resources/reader";

const imageVariants = {
  tile: { frame: "relative aspect-square bg-card", image: "object-contain p-5" },
  thumbnail: { frame: "relative aspect-square", image: "object-contain" },
  cover: { frame: "relative aspect-square", image: "object-cover" },
  illustration: { frame: "", image: "object-contain" },
} as const;

interface ResourceImageProps {
  image: string | null;
  name: string;
  variant?: keyof typeof imageVariants;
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
  eager = false,
  className,
}: Omit<ResourceImageProps, "image"> & { src: string | undefined }) {
  const [failed, setFailed] = useState(false);
  const styles = imageVariants[variant];
  const iconOnly = variant === "thumbnail" || variant === "cover";
  const illustration = variant === "illustration";
  const Frame = illustration ? "div" : "span";
  return (
    <Frame
      className={cn("flex items-center justify-center overflow-hidden", styles.frame, className)}
    >
      {src && !failed ? (
        <img
          src={src}
          alt={name}
          loading={eager ? "eager" : "lazy"}
          decoding="async"
          onError={() => setFailed(true)}
          className={cn("size-full", styles.image)}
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
            className={cn(iconOnly ? "size-4" : "size-7", "opacity-40")}
          />
          {!iconOnly && <span className="text-xs">暂无图片</span>}
        </Frame>
      )}
    </Frame>
  );
}
