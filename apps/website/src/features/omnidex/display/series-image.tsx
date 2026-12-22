import { cn } from "@/ui/lib/utils";
import type { OmnidexEntrySummary } from "../data/entry.ts";
import { ResourceImage } from "@/features/resources/resource-image";
import { seriesPreview } from "./series-preview";

type PreviewItem = Pick<OmnidexEntrySummary, "id" | "name" | "image">;
export function SeriesImage({
  name,
  image,
  memberIds,
  items,
  eager = false,
}: {
  name: string;
  image: string | null;
  memberIds: readonly number[] | null;
  items: readonly PreviewItem[];
  eager?: boolean;
}) {
  const preview = image ? [] : seriesPreview(memberIds, items);
  if (image || preview.length === 0)
    return (
      <ResourceImage
        image={image}
        alt={name}
        variant="cover"
        className="aspect-2/1"
        eager={eager}
      />
    );
  return (
    <div
      className={cn(
        "grid aspect-2/1 gap-1 bg-muted p-2",
        preview.length <= 3 ? "auto-cols-fr grid-flow-col grid-rows-1" : "grid-cols-3 grid-rows-2",
      )}
    >
      {preview.map((item) => (
        <ResourceImage
          key={item.id}
          image={item.image}
          alt={item.name}
          variant="thumbnail"
          className="aspect-auto size-full min-h-0 min-w-0"
          eager={eager}
        />
      ))}
    </div>
  );
}
