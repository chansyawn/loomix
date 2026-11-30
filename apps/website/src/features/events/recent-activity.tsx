import { Link } from "@tanstack/react-router";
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
import { useDetailResource } from "../detail-page/use-detail-resource";
import { RecordImage } from "../omnidex/record-image";
import { loadBirthdays } from "./birthdays";
import { useEventClock } from "./clock";
import { siteEvents } from "./events";
import { recentEntries } from "./recent-entries";

const statusVariants = {
  已结束: "outline",
  即将开始: "secondary",
  进行中: "default",
} as const;

export function RecentActivity() {
  const now = useEventClock();
  const birthdays = useDetailResource(loadBirthdays);
  const entries =
    now === null
      ? []
      : recentEntries(siteEvents, birthdays?.status === "ready" ? birthdays.value : [], now);
  const loading = now === null || birthdays?.status === "loading";

  return (
    <section
      aria-label="近期活动"
      className="flex h-full min-h-0 flex-col gap-1 rounded-2xl border bg-card px-2 py-1.5 text-card-foreground"
    >
      <h2 className="px-1 font-heading text-sm font-semibold">近期活动</h2>
      {entries.length > 0 && (
        <div
          role="region"
          aria-label="活动列表"
          tabIndex={0}
          className="min-h-0 flex-1 overflow-y-auto px-1 pb-0.5"
        >
          <ItemGroup>
            {entries.map(({ id, title, time, status, description, neighbor }) => (
              <div key={id} role="listitem">
                <Item
                  variant="outline"
                  size="xs"
                  className="flex-nowrap"
                  render={
                    neighbor && <Link to="/neighbors/$id" params={{ id: String(neighbor.id) }} />
                  }
                >
                  <ItemMedia variant="image" aria-hidden="true">
                    {neighbor ? (
                      <RecordImage
                        key={neighbor.avatar}
                        image={neighbor.avatar}
                        name=""
                        inset="none"
                        background="none"
                        fallback="icon"
                        className="size-full"
                      />
                    ) : (
                      <CalendarDaysIcon className="size-4.5" />
                    )}
                  </ItemMedia>
                  <ItemContent className="min-w-0">
                    <ItemTitle className="max-w-full">
                      <span className="min-w-0 wrap-anywhere">{title}</span>
                      {status && <Badge variant={statusVariants[status]}>{status}</Badge>}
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
      {entries.length === 0 && loading && (
        <Skeleton className="min-h-12" role="status" aria-label="正在加载活动" />
      )}
      {entries.length === 0 && now !== null && birthdays?.status === "ready" && (
        <Empty>
          <EmptyHeader>
            <EmptyTitle>暂无近期活动</EmptyTitle>
          </EmptyHeader>
        </Empty>
      )}
      {birthdays?.status === "error" && (
        <div className="flex flex-wrap items-center justify-between gap-1 px-1">
          <p role="status" className="text-xs text-muted-foreground">
            友邻生日加载失败
          </p>
          <Button size="xs" variant="ghost" onClick={birthdays.retry}>
            重试
          </Button>
        </div>
      )}
    </section>
  );
}
