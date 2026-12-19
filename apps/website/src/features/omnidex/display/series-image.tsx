import { cn } from "@/ui/lib/utils";
import type { OmnidexEntrySummary } from "../data/entry.ts";
import { ResourceImage } from "@/features/resources/resource-image";
import { seriesPreview } from "./series-preview";

type PreviewItem = Pick<OmnidexEntrySummary, "id" | "name" | "image">;
type PreviewProps = {
  name: string;
  image: string | null;
  eager?: boolean;
  variant?: "detail" | "card";
};

export function SeriesImage({
  memberIds,
  items,
  ...props
}: PreviewProps & {
  memberIds: readonly number[] | null;
  items: readonly PreviewItem[];
}) {
  const preview = props.image ? [] : seriesPreview(memberIds, items);
  return <SeriesPreviewImage {...props} preview={preview} />;
}

export function SeriesPreviewImage({
  name,
  image,
  preview,
  eager = false,
  variant = "detail",
}: PreviewProps & { preview: readonly PreviewItem[] }) {
  const sizeClass = variant === "card" ? "aspect-auto size-full" : "aspect-2/1";
  if (image || preview.length === 0)
    return (
      <ResourceImage
        image={image}
        alt={variant === "detail" ? name : ""}
        variant="cover"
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
        <ResourceImage
          key={item.id}
          image={item.image}
          alt={variant === "detail" ? item.name : ""}
          variant={variant === "card" ? "card" : "thumbnail"}
          className="aspect-auto size-full min-h-0 min-w-0"
          eager={eager}
        />
      ))}
    </div>
  );
}
