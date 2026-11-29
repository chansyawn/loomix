import { Link } from "@tanstack/react-router";
import { Temporal } from "temporal-polyfill";
import { Button } from "@/ui/components/button";
import type { DetailResourceState } from "../detail-page/use-detail-resource";
import type { Birthday } from "./birthdays";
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
        <ul className="divide-y rounded-lg border px-3">
          {entries.map((entry) => (
            <li key={entry.display.id} className="grid gap-1 py-2 text-sm">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                {entry.neighborId === undefined ? (
                  <span className="font-medium">{entry.title}</span>
                ) : (
                  <Link
                    to="/neighbors/$id"
                    params={{ id: String(entry.neighborId) }}
                    className="font-medium underline underline-offset-4"
                  >
                    {entry.title}
                  </Link>
                )}
                <span className="text-muted-foreground">{entry.time}</span>
              </div>
              {entry.description && <p>{entry.description}</p>}
            </li>
          ))}
        </ul>
      )}
      {birthdays?.status === "ready" && entries.length === 0 && (
        <p className="text-sm text-muted-foreground">当天没有事件或友邻生日。</p>
      )}
      {birthdays?.status === "loading" && (
        <p role="status" className="text-sm text-muted-foreground">
          正在加载友邻生日…
        </p>
      )}
      {birthdays?.status === "error" && (
        <div className="flex items-center gap-2 text-sm">
          <span role="status">生日资料加载失败</span>
          <Button variant="outline" size="sm" onClick={birthdays.retry}>
            重试
          </Button>
        </div>
      )}
    </section>
  );
}
