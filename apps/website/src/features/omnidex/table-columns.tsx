import { m } from "@/paraglide/messages.js";
import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { Skeleton } from "@/ui/components/skeleton";
import { cn } from "@/ui/lib/utils";
import { RarityBadge } from "./rarity";
import { ResourceImage } from "@/features/resources/resource-image";
import {
  tableLinkClassName,
  TextCell,
  type ListColumn,
} from "@/features/wiki-pages/list-page/table-columns";
import { CardFaceImage } from "../resources/card-face-image";
import { itemLocation, type ItemDestination } from "./entry-location";
import { useOmnidexOrigin } from "./navigation";

type OmnidexNameRecord = ItemDestination & { name: string; image: string | null };
type OmnidexNameLocation = ReturnType<typeof itemLocation> & { hash?: string };

export function OmnidexNameCell({
  record,
  location = itemLocation(record),
}: {
  record: OmnidexNameRecord;
  location?: OmnidexNameLocation | null;
}) {
  const origin = useOmnidexOrigin();
  const layoutClassName = "flex min-w-0 items-center gap-3";
  const media = (
    <div className="w-10 shrink-0 overflow-hidden rounded-md" aria-hidden="true">
      {record.card ? (
        <div className="grid size-10 grid-cols-1 grid-rows-1 place-items-center">
          <CardFaceImage face={record.card.face} className="h-full max-w-full" />
        </div>
      ) : (
        <ResourceImage image={record.image} alt="" variant="thumbnail" />
      )}
    </div>
  );
  const link = location && {
    ...location,
    state: { omnidexOrigin: origin },
    title: record.name,
  };
  if (record.card && link) {
    return (
      <Link {...link} className={cn(tableLinkClassName, layoutClassName, "group")}>
        {media}
        <span className="truncate group-hover:underline">{record.name}</span>
      </Link>
    );
  }
  return (
    <div className={layoutClassName}>
      {media}
      {link ? (
        <Link {...link} className={tableLinkClassName}>
          {record.name}
        </Link>
      ) : (
        <span className="truncate font-medium" title={record.name}>
          {record.name}
        </span>
      )}
    </div>
  );
}

export function omnidexNameColumn<T extends OmnidexNameRecord>(header = m.name()): ListColumn<T> {
  return {
    id: "name",
    header,
    width: 200,
    value: (record) => record.name,
    cell: (record) => <OmnidexNameCell record={record} />,
    skeleton: (
      <div className="flex items-center gap-3">
        <Skeleton className="size-10 shrink-0" />
        <Skeleton className="h-4 w-24" />
      </div>
    ),
  };
}

export function recordColumns<
  T extends OmnidexNameRecord & { rarity: number | null },
>(): ListColumn<T>[] {
  return [
    omnidexNameColumn<T>(),
    {
      id: "rarity",
      header: m.rarity(),
      width: 112,
      value: (record) => record.rarity,
      cell: (record) =>
        record.rarity === null ? <TextCell value={null} /> : <RarityBadge rarity={record.rarity} />,
      skeleton: <Skeleton className="h-5 w-14" />,
    },
  ];
}

export function membershipStatus(hasMemberships: boolean, complete: boolean, noun: string) {
  return hasMemberships
    ? undefined
    : complete
      ? m.no_membership({ group: noun })
      : m.members_unknown();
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
