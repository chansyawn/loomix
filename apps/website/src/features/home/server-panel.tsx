import { m } from "@/paraglide/messages.js";
import { dailyRefreshTime, type serverClock } from "./server-clock";
import styles from "./home.module.css";

export function ServerPanel({ clock }: { clock: ReturnType<typeof serverClock> }) {
  const { today, time, zone, minutesUntilRefresh } = clock;
  return (
    <div
      className={`${styles.serverPanel} journal-stitch relative grid items-center card-panel shadow-paper`}
      data-loading={m.loading()}
    >
      <dl className="grid grid-cols-2 gap-x-2 gap-y-1 text-center type-name tabular-nums @min-[20rem]/home:type-title @min-[23rem]/home:type-section">
        <div className="row-span-2 grid grid-rows-subgrid">
          <dt className="self-end type-caption text-balance text-muted-foreground">
            {m.server_time()} <span className="whitespace-nowrap">· {zone}</span>
          </dt>
          <dd>
            <time
              dateTime={clock.dateTime}
              className="flex flex-wrap items-baseline justify-center gap-x-1 @min-[23rem]/home:gap-x-2"
            >
              <span className="type-caption @min-[23rem]/home:type-body">
                {m.month_day({ month: today.month, day: today.day })}
              </span>
              <span>{time}</span>
            </time>
          </dd>
        </div>
        <div className="row-span-2 grid grid-rows-subgrid">
          <dt className="self-end type-caption text-balance text-muted-foreground">
            {m.until_daily_reset()} <span className="whitespace-nowrap">· {dailyRefreshTime}</span>
          </dt>
          <dd className="text-balance">
            {m.server_reset_countdown({
              hours: Math.floor(minutesUntilRefresh / 60),
              minutes: String(minutesUntilRefresh % 60).padStart(2, "0"),
            })}
          </dd>
        </div>
      </dl>
    </div>
  );
}
