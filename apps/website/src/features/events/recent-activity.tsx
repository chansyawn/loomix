import { m } from "@/paraglide/messages.js";
import { Link, useLoaderData } from "@tanstack/react-router";
import { CalendarDaysIcon, ChevronRightIcon } from "lucide-react";
import { Badge } from "@/ui/components/badge";
import { Button } from "@/ui/components/button";
import { Empty, EmptyHeader, EmptyTitle } from "@/ui/components/empty";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@/ui/components/item";
import { Skeleton } from "@/ui/components/skeleton";
import { useResource } from "@/features/resources/use-resource";
import { ResourceImage } from "@/features/resources/resource-image";
import { loadBirthdays } from "./birthdays";
import { useEventClock } from "./clock";
import { siteEvents } from "./events";
import { recentEntries } from "./recent-entries";

const statusLabels = { 进行中: m.event_ongoing, 即将开始: m.event_upcoming, 已结束: m.event_ended };

const statusVariants = {
  已结束: "ghost",
  即将开始: "secondary",
  进行中: "default",
} as const;

export function RecentActivity() {
  const initial = useLoaderData({ from: "/" });
  const now = useEventClock(initial.now);
  const birthdays = useResource(initial.birthdays === null ? loadBirthdays : undefined);
  const data = initial.birthdays ?? (birthdays?.status === "ready" ? birthdays.value : null);
  const entries = recentEntries(siteEvents, data ?? [], now);

  return (
    <section
      aria-label={m.recent_activity()}
      className="flex min-w-0 flex-col gap-2 rounded-3xl bg-card p-3 pt-5"
    >
      <h2 className="px-3 font-heading text-base font-bold">
        <span className="journal-marker">{m.recent_activity()}</span>
      </h2>
      {entries.length > 0 && (
        <div
          role="region"
          aria-label={m.activity_list()}
          tabIndex={0}
          className="max-h-80 overflow-y-auto p-1"
        >
          <ItemGroup>
            {entries.map(({ id, title, time, status, description, neighbor }) => (
              <div key={id} role="listitem">
                <Item
                  size="xs"
                  className="flex-nowrap"
                  render={
                    neighbor && <Link to="/neighbors/$id" params={{ id: String(neighbor.id) }} />
                  }
                >
                  <ItemMedia variant="image" aria-hidden="true">
                    {neighbor ? (
                      <ResourceImage
                        image={neighbor.avatar}
                        alt=""
                        variant="thumbnail"
                        className="size-full"
                      />
                    ) : (
                      <CalendarDaysIcon className="size-4.5" />
                    )}
                  </ItemMedia>
                  <ItemContent className="min-w-0">
                    <ItemTitle className="max-w-full flex-wrap">
                      <span className="min-w-0 wrap-anywhere whitespace-normal">{title}</span>
                      {status && (
                        <Badge variant={statusVariants[status]}>{statusLabels[status]()}</Badge>
                      )}
                    </ItemTitle>
                    <ItemDescription className="wrap-anywhere">{time}</ItemDescription>
                    {description && <p className="text-xs wrap-anywhere">{description}</p>}
                  </ItemContent>
                  {neighbor && (
                    <ItemActions aria-hidden="true">
                      <ChevronRightIcon className="size-4 text-muted-foreground" />
                    </ItemActions>
                  )}
                </Item>
              </div>
            ))}
          </ItemGroup>
        </div>
      )}
      {entries.length === 0 && birthdays?.status === "loading" && (
        <Skeleton className="min-h-12" role="status" aria-label={m.loading_activity()} />
      )}
      {entries.length === 0 && data && (
        <Empty>
          <EmptyHeader>
            <EmptyTitle>{m.no_recent_activity()}</EmptyTitle>
          </EmptyHeader>
        </Empty>
      )}
      {birthdays?.status === "error" && (
        <div className="flex flex-wrap items-center justify-between gap-1 px-1">
          <p role="status" className="text-xs text-muted-foreground">
            {m.birthdays_failed()}
          </p>
          <Button size="xs" variant="ghost" onClick={birthdays.retry}>
            {m.retry()}
          </Button>
        </div>
      )}
    </section>
  );
}
