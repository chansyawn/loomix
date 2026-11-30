import type { ReactNode } from "react";
import { Skeleton } from "@/ui/components/skeleton";

export function CalendarFrame({ children, loading }: { children: ReactNode; loading?: boolean }) {
  return (
    <section
      aria-labelledby="home-calendar"
      aria-busy={loading}
      className="@container/calendar grid min-w-0 gap-4"
    >
      <h2 id="home-calendar" className="font-heading text-lg font-semibold">
        活动日历
      </h2>
      <div className="grid min-w-0 grid-cols-1 items-start gap-4 @min-[56rem]/calendar:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] @min-[56rem]/calendar:gap-6">
        {children}
      </div>
    </section>
  );
}

export function DayDetailsLoading() {
  return <Skeleton aria-hidden="true" className="h-24 w-full" />;
}

export function CalendarLoading() {
  return (
    <CalendarFrame loading>
      <Skeleton
        aria-hidden="true"
        className="col-span-full h-128 w-full @min-[56rem]/calendar:h-112"
      />
    </CalendarFrame>
  );
}
