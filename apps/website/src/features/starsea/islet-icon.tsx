import { ResourceImage } from "@/features/resources/resource-image";
import { cn } from "@/ui/lib/utils";

export function IsletIcon({ image, className }: { image: string; className: string }) {
  return (
    <ResourceImage
      image={image}
      alt=""
      variant="thumbnail"
      className={cn("shrink-0 [&_img]:journal-ink", className)}
    />
  );
}
