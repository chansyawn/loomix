import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { Skeleton } from "@/ui/components/skeleton";
import { cn } from "@/ui/lib/utils";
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
type CatalogNameLocation = ReturnType<typeof catalogEntryLocation> & { hash?: string };

export function CatalogNameCell({
  record,
  location = catalogEntryLocation(record),
  nameClassName,
}: {
  record: CatalogNameRecord;
  location?: CatalogNameLocation | null;
  nameClassName?: string;
}) {
  const origin = useOmnidexOrigin();
  return (
    <div className="flex min-w-0 items-center gap-3">
      <div className="w-10 shrink-0 overflow-hidden rounded-md" aria-hidden="true">
        <ResourceImage image={record.image} name="" variant="thumbnail" />
      </div>
      {location ? (
        <Link
          {...location}
          state={{ omnidexOrigin: origin }}
          className={cn(tableLinkClassName, nameClassName)}
          title={record.name}
        >
          {record.name}
        </Link>
      ) : (
        <span className={cn("truncate font-medium", nameClassName)} title={record.name}>
          {record.name}
        </span>
      )}
    </div>
  );
}

export function catalogNameColumn<T extends CatalogNameRecord>(header = "名称"): ListColumn<T> {
  return {
    id: "name",
    header,
    width: 240,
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

export function recordColumns<
  T extends CatalogNameRecord & { quality: number | null },
>(): ListColumn<T>[] {
  return [
    catalogNameColumn<T>(),
    {
      id: "quality",
      header: "品阶",
      width: 112,
      sortable: true,
      value: (record) => record.quality,
      cell: (record) =>
        record.quality === null ? (
          <TextCell value={null} />
        ) : (
          <QualityBadge quality={record.quality} />
        ),
      skeleton: <Skeleton className="h-5 w-14" />,
    },
  ];
}

export function membershipStatus(hasMemberships: boolean, complete: boolean, noun: string) {
  return hasMemberships ? undefined : complete ? `未归入${noun}` : "成员信息未提供";
}

export function MembershipCell<T>({
  groups,
  complete,
  noun,
  renderLink,
}: {
  groups: T[];
  complete: boolean;
  noun: string;
  renderLink: (group: T) => ReactNode;
}) {
  const status = membershipStatus(groups.length > 0, complete, noun);
  return status ? (
    <span className="text-muted-foreground">{status}</span>
  ) : (
    <div className="flex flex-wrap gap-x-3 gap-y-1">{groups.map(renderLink)}</div>
  );
}
