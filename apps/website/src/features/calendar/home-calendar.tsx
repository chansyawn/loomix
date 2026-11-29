import { useCalendarController } from "@fullcalendar/react";
import { useEffect, useState } from "react";
import { EventCalendar } from "@/ui/components/event-calendar";
import { useDetailResource } from "../detail-page/use-detail-resource";
import { siteEvents } from "../events/events";
import { beijingDay, timeZone } from "../events/time";
import { BirthdayAvatar } from "./birthday-avatar";
import { loadBirthdays } from "./birthdays";
import { useCalendarClock } from "./clock";
import { DayDetails } from "./day-details";
import { calendarEntries, dayEntries, type DayRange } from "./entries";
import { moveMonth, selectDate, type CalendarSelection } from "./navigation";

function MonthCalendar({ now }: { now: number }) {
  const today = beijingDay(now).toString();
  const controller = useCalendarController();
  const birthdays = useDetailResource(loadBirthdays);
  const [manual, setManual] = useState<CalendarSelection | null>(null);
  const [range, setRange] = useState<DayRange | null>(null);
  const { date, month } = manual ?? selectDate(today);
  const entries = range
    ? calendarEntries(siteEvents, birthdays?.status === "ready" ? birthdays.value : [], range)
    : [];
  const entriesById = new Map(entries.map((entry) => [entry.display.id, entry]));

  useEffect(() => {
    if (controller.view && beijingDay(controller.view.currentStart).toString() !== month) {
      controller.gotoDate(month);
    }
  }, [controller, month]);

  return (
    <section aria-labelledby="home-calendar" className="@container/calendar grid min-w-0 gap-4">
      <div className="flex items-baseline justify-between gap-2">
        <h2 id="home-calendar" className="font-heading text-lg font-semibold">
          活动日历
        </h2>
        <span className="text-xs text-muted-foreground">北京时间</span>
      </div>
      <div className="grid min-w-0 grid-cols-1 items-start gap-4 @min-[56rem]/calendar:grid-cols-2 @min-[56rem]/calendar:gap-6">
        <EventCalendar
          navigation={{
            monthTitle: `${month.slice(0, 4)} 年 ${Number(month.slice(5, 7))} 月`,
            onToday: () => setManual(null),
            onMonthChange: (step) => setManual(moveMonth(month, step)),
          }}
          controller={controller}
          initialDate={today}
          timeZone={timeZone}
          events={entries.map((entry) => entry.display)}
          eventContent={({ event }) => {
            const entry = entriesById.get(event.id);
            if (!entry?.neighbor) return true;
            return (
              <span className="flex min-w-0 items-center gap-1 overflow-hidden">
                <BirthdayAvatar avatar={entry.neighbor.avatar} className="size-4 shrink-0" />
                <span className="truncate">{entry.title}</span>
              </span>
            );
          }}
          datesSet={(info) => {
            const start = info.startStr.slice(0, 10);
            const end = info.endStr.slice(0, 10);
            setRange((previous) =>
              previous?.start === start && previous.end === end ? previous : { start, end },
            );
          }}
          isSelectedDay={(value) => beijingDay(value).toString() === date}
          dateClick={(info) => setManual(selectDate(info.dateStr))}
          navLinkDayClick={(value) => setManual(selectDate(beijingDay(value).toString()))}
          moreLinkClick={(info) => {
            setManual({ month, date: beijingDay(info.date).toString() });
            return "popover";
          }}
        />
        {range && (
          <DayDetails date={date} entries={dayEntries(entries, date)} birthdays={birthdays} />
        )}
      </div>
    </section>
  );
}

export function HomeCalendar() {
  const now = useCalendarClock();
  return now === null ? null : <MonthCalendar now={now} />;
}
