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
  variant = "detail",
}: {
  name: string;
  image: string | null;
  memberIds: readonly number[] | null;
  items: readonly Pick<CatalogEntrySummary, "id" | "name" | "image">[];
  eager?: boolean;
  variant?: "detail" | "card";
}) {
  const sizeClass = variant === "card" ? "aspect-auto size-full" : "aspect-2/1";
  const preview = image ? [] : seriesPreview(memberIds, items);
  if (image || preview.length === 0)
    return (
      <RecordImage
        key={image}
        image={image}
        name={name}
        fit="cover"
        inset="none"
        className={sizeClass}
        eager={eager}
      />
    );
  return (
    <div
      className={cn(
        "grid gap-1 bg-muted p-2",
        preview.length <= 3 ? "auto-cols-fr grid-flow-col grid-rows-1" : "grid-cols-3 grid-rows-2",
        sizeClass,
        variant === "card" && "pb-8",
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
