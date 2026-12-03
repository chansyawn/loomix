import { Link } from "@tanstack/react-router";
import { Skeleton } from "@/ui/components/skeleton";
import { QualityBadge } from "./quality";
import { ResourceImage } from "@/features/resources/resource-image";
import {
  tableLinkClassName,
  TextCell,
  type ListColumn,
} from "@/features/wiki-pages/list-page/table-columns";
import { catalogEntryLocation } from "./entry-location";
import { useOmnidexOrigin } from "./navigation";

type CatalogNameRecord = { id: number; name: string; image: string | null };

function CatalogNameCell({ record }: { record: CatalogNameRecord }) {
  const origin = useOmnidexOrigin();
  return (
    <div className="flex min-w-0 items-center gap-3">
      <div className="w-10 shrink-0 overflow-hidden rounded-md" aria-hidden="true">
        <ResourceImage image={record.image} name="" variant="thumbnail" />
      </div>
      <Link
        {...catalogEntryLocation(record)}
        state={{ omnidexOrigin: origin }}
        className={tableLinkClassName}
        title={record.name}
      >
        {record.name}
      </Link>
    </div>
  );
}

export function catalogNameColumn<T extends CatalogNameRecord>(header = "名称"): ListColumn<T> {
  return {
    id: "name",
    header,
    width: 176,
    sortable: true,
    value: (record) => record.name,
    cell: (record) => <CatalogNameCell record={record} />,
    skeleton: (
      <div className="flex items-center gap-3">
        <Skeleton className="size-10 shrink-0" />
        <Skeleton className="h-4 w-24" />
      </div>
    ),
  };
}

export function qualityColumn<T extends { quality: number | null }>(
  sortable = true,
): ListColumn<T> {
  return {
    id: "quality",
    header: "品阶",
    width: 112,
    sortable,
    value: (record) => record.quality,
    cell: (record) =>
      record.quality === null ? (
        <TextCell value={null} />
      ) : (
        <QualityBadge quality={record.quality} />
      ),
    skeleton: <Skeleton className="h-5 w-14" />,
  };
}

export function recordColumns<T extends CatalogNameRecord & { quality: number | null }>(
  ...fields: ListColumn<T>[]
): ListColumn<T>[] {
  return [catalogNameColumn<T>(), ...fields, qualityColumn<T>()];
}
