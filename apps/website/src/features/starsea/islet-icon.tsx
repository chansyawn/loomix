import { ResourceImage } from "@/features/resources/resource-image";
import { cn } from "@/ui/lib/utils";
import type { ReactNode } from "react";

export function IsletIcon({
  image,
  className,
  onCover = false,
  fallback,
}: {
  image: string;
  className: string;
  onCover?: boolean;
  fallback?: ReactNode;
}) {
  return (
    <ResourceImage
      image={image}
      fallback={fallback}
      alt=""
      variant="thumbnail"
      className={cn(
        "[&_img]:opacity-75 [&_img]:brightness-0 [&_img]:sepia",
        !onCover && "shrink-0 dark:[&_img]:brightness-100 dark:[&_img]:sepia-0",
        className,
      )}
    />
  );
}
