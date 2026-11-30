import { useState } from "react";
import { Temporal } from "temporal-polyfill";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/ui/components/dialog";
import { EventCalendarToolbar } from "@/ui/components/event-calendar-toolbar";
import { Button } from "@/ui/components/button";
import { useDetailResource } from "../detail-page/use-detail-resource";
import { siteEvents } from "../events/events";
import { beijingDay } from "../events/time";
import { loadBirthdays } from "./birthdays";
import { useCalendarClock } from "./clock";
import { DayDetails } from "./day-details";
import { calendarEntries, dayEntries } from "./entries";
import { moveMonth, selectDate, type CalendarSelection } from "./navigation";

const weekdays = ["一", "二", "三", "四", "五", "六", "日"];

export function HomeCalendar({ family }: { family: "small" | "large" }) {
  const now = useCalendarClock();
  const birthdays = useDetailResource(loadBirthdays);
  const [manual, setManual] = useState<CalendarSelection | null>(null);
  if (now === null) return <div className="h-full animate-pulse rounded-2xl bg-muted" />;

  const today = beijingDay(now).toString();
  const { date, month } = manual ?? selectDate(today);
  const first = Temporal.PlainDate.from(month);
  const start = first.subtract({ days: first.dayOfWeek - 1 });
  const entries = calendarEntries(
    siteEvents,
    birthdays?.status === "ready" ? birthdays.value : [],
    {
      start: start.toString(),
      end: start.add({ weeks: 6 }).toString(),
    },
  );

  const monthView = (
    <section
      aria-label="活动日历"
      className="@container/month flex h-full min-w-0 flex-col rounded-2xl border bg-card p-2 text-card-foreground"
    >
      <h2 className="px-2 pt-1 text-xs font-semibold text-muted-foreground">活动日历</h2>
      <EventCalendarToolbar
        monthTitle={first.toLocaleString("zh-CN", { year: "numeric", month: "long" })}
        onToday={() => setManual(null)}
        onMonthChange={(step) => setManual(moveMonth(month, step))}
      />
      <div
        aria-hidden="true"
        className="grid grid-cols-7 border-y bg-muted/50 py-1 text-center text-xs text-muted-foreground"
      >
        {weekdays.map((weekday) => (
          <span key={weekday}>{weekday}</span>
        ))}
      </div>
      <Dialog>
        <div className="grid flex-1 auto-rows-fr grid-cols-7">
          {Array.from({ length: 42 }, (_, index) => {
            const day = start.add({ days: index });
            const iso = day.toString();
            const events = dayEntries(entries, iso);
            return (
              <DialogTrigger
                key={iso}
                aria-label={`${iso}，${events.length} 项日程`}
                aria-current={iso === today ? "date" : undefined}
                onClick={() => setManual({ month, date: iso })}
                className="flex min-w-0"
              >
                <span className="flex w-full flex-col items-center gap-0.5 rounded-md border-b border-border/50 px-0.5 py-1 text-xs hover:bg-accent">
                  <span
                    data-outside={day.month !== first.month}
                    data-selected={date === iso}
                    data-today={today === iso}
                    className="inline-grid min-h-6 min-w-6 place-items-center rounded-full data-[outside=true]:text-muted-foreground data-[selected=true]:bg-primary data-[selected=true]:text-primary-foreground data-[today=true]:ring-1 data-[today=true]:ring-primary"
                  >
                    {day.day}
                  </span>
                  {events.length > 0 && (
                    <>
                      <span className="size-1.5 rounded-full bg-primary @min-[360px]/month:hidden" />
                      <span className="hidden max-w-full truncate rounded-sm bg-secondary px-1 text-secondary-foreground @min-[360px]/month:block">
                        {events[0].title}
                      </span>
                      {events[1] && (
                        <span className="hidden max-w-full truncate @min-[560px]/month:block">
                          {events[1].title}
                        </span>
                      )}
                      {events.length > 2 && (
                        <span className="hidden text-muted-foreground @min-[560px]/month:block">
                          +{events.length - 2}
                        </span>
                      )}
                    </>
                  )}
                </span>
              </DialogTrigger>
            );
          })}
        </div>
        <DialogContent className="max-h-[80dvh] overflow-y-auto">
          <DialogTitle>日程详情</DialogTitle>
          <DayDetails date={date} entries={dayEntries(entries, date)} birthdays={birthdays} />
        </DialogContent>
      </Dialog>
      {birthdays?.status === "error" && (
        <div className="flex items-center justify-between px-2 text-xs">
          <span role="status">生日数据暂不可用</span>
          <Button size="sm" variant="ghost" onClick={birthdays.retry}>
            重试
          </Button>
        </div>
      )}
    </section>
  );

  if (family === "large") return monthView;
  const upcoming = calendarEntries(
    siteEvents,
    birthdays?.status === "ready" ? birthdays.value : [],
    {
      start: today,
      end: beijingDay(now).add({ days: 7 }).toString(),
    },
  ).sort((left, right) => left.start.localeCompare(right.start) || left.order - right.order);

  return (
    <section
      aria-label="活动日历"
      className="flex h-full flex-col gap-2 rounded-2xl border bg-card p-3 text-card-foreground"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-heading font-semibold">活动日历</h2>
        <Dialog>
          <DialogTrigger render={<Button variant="ghost" size="sm" />}>查看月历</DialogTrigger>
          <DialogContent className="max-h-[85dvh] overflow-y-auto">
            <DialogTitle>活动月历</DialogTitle>
            {monthView}
          </DialogContent>
        </Dialog>
      </div>
      {upcoming.length ? (
        <ul className="grid gap-1 text-sm">
          {upcoming.slice(0, 3).map((entry) => (
            <li key={entry.display.id} className="flex min-w-0 gap-2">
              <span className="shrink-0 text-muted-foreground">
                {entry.start <= today ? "今日" : entry.start.slice(5)}
              </span>
              <span className="truncate">{entry.title}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">未来七天暂无已知日程</p>
      )}
    </section>
  );
}
