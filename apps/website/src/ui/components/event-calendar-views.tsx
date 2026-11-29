import FullCalendar, { type CalendarOptions } from "@fullcalendar/react";
import "@fullcalendar/react/skeleton.css";
import { cn } from "cn";
import { XIcon } from "lucide-react";

export function EventCalendarViews({
  isSelectedDay,
  ...options
}: CalendarOptions & {
  isSelectedDay: (date: Date) => boolean;
}) {
  return (
    <FullCalendar
      {...options}
      headerToolbar={false}
      eventColor="var(--primary)"
      eventContrastColor="var(--primary-foreground)"
      eventClass="pointer-events-none"
      dayNarrowWidth={100}
      dayHeaderAlign="center"
      dayHeaderClass="justify-center border-y bg-muted/40"
      dayHeaderInnerClass="py-2 text-xs text-muted-foreground"
      dayCellClass="border"
      dayCellTopClass="flex justify-center"
      dayCellTopContent={(info) =>
        info.textParts.find((part) => part.type === "day")?.value ?? info.dayNumberText
      }
      dayCellTopInnerClass={(info) =>
        cn(
          "m-1 inline-flex size-7 items-center justify-center rounded-full text-sm whitespace-nowrap hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring",
          info.isOther && "text-muted-foreground",
          info.isToday && "bg-secondary font-semibold text-secondary-foreground hover:bg-secondary",
          isSelectedDay(info.date) &&
            "bg-primary font-semibold text-primary-foreground hover:bg-primary",
        )
      }
      dayCellBottomClass="min-h-4 sm:min-h-6"
      dayCellInnerClass={(info) => cn(info.inPopover && "p-2")}
      tableHeaderClass="bg-background"
      blockEventClass="border-transparent bg-(--fc-event-color)"
      blockEventInnerClass="text-(--fc-event-contrast-color)"
      blockEventTimeClass="truncate"
      blockEventTitleClass="truncate"
      rowEventClass={(info) =>
        cn("mx-px mb-px", info.isStart && "rounded-s-sm", info.isEnd && "rounded-e-sm")
      }
      rowEventInnerClass="gap-1 px-1 py-0.5 text-xs"
      listItemEventClass="mx-px mb-px items-center rounded-sm"
      listItemEventBeforeClass="rounded-full border-4 border-(--fc-event-color)"
      listItemEventInnerClass="flex items-center gap-1 p-0.5 text-xs"
      listItemEventTimeClass="truncate"
      listItemEventTitleClass="truncate font-medium"
      rowMoreLinkClass="mx-px mb-px rounded-sm hover:bg-accent focus-visible:outline-2"
      rowMoreLinkInnerClass="truncate px-1 text-xs"
      moreLinkText={(count) => `另有 ${count} 项`}
      popoverFormat={{ month: "numeric", day: "numeric", weekday: "short" }}
      popoverClass="pointer-events-auto m-1 min-w-48 overflow-hidden rounded-md border bg-popover text-popover-foreground shadow-lg [--fc-popover-z:50]"
      popoverCloseClass="absolute end-2 top-2 size-7 items-center justify-center rounded-full hover:bg-accent focus-visible:outline-2"
      popoverCloseContent={() => <XIcon className="size-4" />}
    />
  );
}
