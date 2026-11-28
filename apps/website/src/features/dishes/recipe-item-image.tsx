import { resourceUrl } from "@/infrastructure/resources";
import { cn } from "@/ui/lib/utils";

export function RecipeItemImage({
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
