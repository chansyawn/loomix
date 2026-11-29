import type { CalendarOptions } from "@fullcalendar/react";
import dayGridPlugin from "@fullcalendar/react/daygrid";
import interactionPlugin from "@fullcalendar/react/interaction";
import zhCN from "@fullcalendar/react/locales/zh-cn";
import { EventCalendarToolbar, type MonthNavigation } from "./event-calendar-toolbar";
import { EventCalendarViews } from "./event-calendar-views";

const plugins = [dayGridPlugin, interactionPlugin];

export function EventCalendar({
  navigation,
  isSelectedDay,
  ...options
}: CalendarOptions & {
  navigation: MonthNavigation;
  isSelectedDay: (date: Date) => boolean;
}) {
  return (
    <div className="min-w-0 rounded-lg border bg-background">
      <EventCalendarToolbar {...navigation} />
      <EventCalendarViews
        {...options}
        isSelectedDay={isSelectedDay}
        plugins={plugins}
        locale={zhCN}
        initialView="dayGridMonth"
        height="auto"
        fixedWeekCount={false}
        firstDay={1}
        navLinks
        dayMaxEvents={2}
        nextDayThreshold="00:00:00"
      />
    </div>
  );
}
