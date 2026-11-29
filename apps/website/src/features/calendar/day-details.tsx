import { Link } from "@tanstack/react-router";
import { CalendarDaysIcon, ChevronRightIcon } from "lucide-react";
import { Temporal } from "temporal-polyfill";
import { Button } from "@/ui/components/button";
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle } from "@/ui/components/empty";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@/ui/components/item";
import type { DetailResourceState } from "../detail-page/use-detail-resource";
import type { Birthday } from "./birthdays";
import { BirthdayAvatar } from "./birthday-avatar";
import type { CalendarEntry } from "./entries";

export function DayDetails({
  date,
  entries,
  birthdays,
}: {
  date: string;
  entries: readonly CalendarEntry[];
  birthdays: DetailResourceState<Birthday[]> | undefined;
}) {
  return (
    <section aria-labelledby="selected-date-heading" className="grid min-w-0 gap-2 wrap-anywhere">
      <h3 id="selected-date-heading" className="font-heading font-semibold">
        {Temporal.PlainDate.from(date).toLocaleString("zh-CN", {
          month: "long",
          day: "numeric",
          weekday: "long",
        })}
      </h3>
      {entries.length > 0 && (
        <ItemGroup className="grid auto-rows-fr">
          {entries.map((entry) => (
            <div role="listitem" key={entry.display.id}>
              <Item
                variant="outline"
                className="h-full flex-nowrap"
                render={
                  entry.neighbor && (
                    <Link to="/neighbors/$id" params={{ id: String(entry.neighbor.id) }} />
                  )
                }
              >
                <ItemMedia variant="image" aria-hidden="true">
                  {entry.neighbor ? (
                    <BirthdayAvatar avatar={entry.neighbor.avatar} className="size-9" />
                  ) : (
                    <CalendarDaysIcon className="size-5" />
                  )}
                </ItemMedia>
                <ItemContent className="min-w-0">
                  <ItemTitle>{entry.title}</ItemTitle>
                  <ItemDescription>{entry.time}</ItemDescription>
                  {entry.description && <p>{entry.description}</p>}
                </ItemContent>
                {entry.neighbor && (
                  <ItemActions aria-hidden="true">
                    <ChevronRightIcon className="size-4 text-muted-foreground" />
                  </ItemActions>
                )}
              </Item>
            </div>
          ))}
        </ItemGroup>
      )}
      {birthdays?.status === "ready" && entries.length === 0 && (
        <Empty variant="outline">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <CalendarDaysIcon aria-hidden="true" />
            </EmptyMedia>
            <EmptyTitle>当天暂无事件</EmptyTitle>
          </EmptyHeader>
        </Empty>
      )}
      {birthdays?.status === "loading" && (
        <p role="status" className="text-sm text-muted-foreground">
          正在加载日历数据…
        </p>
      )}
      {birthdays?.status === "error" && (
        <div className="flex items-center gap-2 text-sm">
          <span role="status">部分日历数据加载失败</span>
          <Button variant="outline" size="sm" onClick={birthdays.retry}>
            重试
          </Button>
        </div>
      )}
    </section>
  );
}
