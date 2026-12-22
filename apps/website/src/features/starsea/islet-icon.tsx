import { ResourceImage } from "@/features/resources/resource-image";
import { cn } from "@/ui/lib/utils";

export function IsletIcon({ image, className }: { image: string; className: string }) {
  return (
    <ResourceImage
      image={image}
      alt=""
      variant="thumbnail"
      className={cn(
        "shrink-0 [&_img]:opacity-75 [&_img]:brightness-0 [&_img]:sepia dark:[&_img]:brightness-100 dark:[&_img]:sepia-0",
        className,
      )}
    />
  );
}
