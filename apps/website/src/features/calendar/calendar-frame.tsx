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
  return (
    <div aria-hidden="true" className="grid min-w-0 gap-2">
      <Skeleton className="h-6 w-32" />
      <Skeleton className="h-16 w-full" />
    </div>
  );
}

export function CalendarLoading() {
  return (
    <CalendarFrame loading>
      <div aria-hidden="true" className="min-w-0 rounded-lg border">
        <div className="flex items-center justify-between gap-3 p-4">
          <Skeleton className="h-7 w-28" />
          <Skeleton className="h-8 w-24" />
        </div>
        <div className="grid grid-cols-7">
          {Array.from({ length: 7 }, (_, index) => (
            <Skeleton key={index} className="mx-auto my-2 h-4 w-5" />
          ))}
          {Array.from({ length: 42 }, (_, index) => (
            <div key={index} className="min-h-14 border-t p-1 sm:min-h-16">
              <Skeleton className="size-7" />
            </div>
          ))}
        </div>
      </div>
      <DayDetailsLoading />
    </CalendarFrame>
  );
}
