import { m } from "@/paraglide/messages.js";
import type { GameServer } from "@/features/game-server/servers";
import { ServerSwitch } from "@/features/game-server/server-switch";
import { dailyRefreshTime, type serverClock } from "./server-clock";
import styles from "./home.module.css";

type ServerPanelProps = {
  server: GameServer;
  clock: ReturnType<typeof serverClock>;
};

export function ServerPanel({ server, clock }: ServerPanelProps) {
  const { today, time, zone, minutesUntilRefresh } = clock;
  return (
    <div
      className={`${styles.serverPanel} @container/clock journal-stitch relative grid min-w-0 items-center card-panel shadow-paper`}
      data-loading={m.loading()}
    >
      <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-2 ps-1">
        <time dateTime={today.toString()} className="type-name tabular-nums">
          {m.month_day({ month: today.month, day: today.day })}
        </time>
        <ServerSwitch server={server} />
      </div>
      <dl className="grid grid-cols-2 gap-x-2 gap-y-1 text-center type-name wrap-anywhere hyphens-auto tabular-nums @min-[17rem]/clock:type-title @min-[21rem]/clock:type-section">
        <div className="row-span-2 grid grid-rows-subgrid">
          <dt className="self-end type-caption text-balance text-muted-foreground">
            {m.server_time()} <span className="whitespace-nowrap">· {zone}</span>
          </dt>
          <dd>
            <time dateTime={clock.dateTime}>{time}</time>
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
