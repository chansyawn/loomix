import { cn } from "cn";
import type { CatalogEntrySummary } from "../omnidex-view.ts";
import { RecordImage } from "./record-image";
import { seriesPreview } from "./series-preview";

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
  items: readonly Pick<CatalogEntrySummary, "id" | "name" | "image">[];
  eager?: boolean;
}) {
  const preview = image ? [] : seriesPreview(memberIds, items);
  if (image || preview.length === 0)
    return (
      <RecordImage
        key={image}
        image={image}
        name={name}
        fit="cover"
        inset="none"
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
        <RecordImage
          key={item.id}
          image={item.image}
          name={item.name}
          inset="sm"
          className="aspect-auto size-full min-h-0 min-w-0"
          eager={eager}
        />
      ))}
    </div>
  );
}
