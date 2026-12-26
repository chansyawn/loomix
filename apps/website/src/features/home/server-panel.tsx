import { AlarmClockIcon } from "lucide-react";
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
  const countdown = m.server_reset_countdown({
    hours: Math.floor(minutesUntilRefresh / 60),
    minutes: String(minutesUntilRefresh % 60).padStart(2, "0"),
  });
  return (
    <div
      className={`${styles.serverPanel} @container/clock relative min-w-0 card-surface tabular-nums shadow-paper`}
      data-loading={m.loading()}
    >
      <div className={styles.clockLayout}>
        <div className="flex items-center gap-[clamp(0.5rem,3cqi,0.875rem)]">
          <time
            dateTime={clock.dateTime}
            className={`${styles.clockTime} font-heading font-bold tracking-tight`}
          >
            <span className="journal-marker">{time}</span>
          </time>
          <div className="grid gap-0.5">
            <time dateTime={today.toString()} className="type-name whitespace-nowrap">
              {m.month_day({ month: today.month, day: today.day })}
            </time>
            <span className="type-caption text-balance text-muted-foreground">
              <span className="@max-[23.75rem]/clock:sr-only">{m.server_time()} · </span>
              <span className="whitespace-nowrap">{zone}</span>
            </span>
          </div>
        </div>
        <div className="@container/server -me-2 grid min-w-0">
          <ServerSwitch server={server} />
        </div>
        <dl className={`${styles.dailyReset} type-caption text-balance text-muted-foreground`}>
          <dt className="flex items-center gap-1.5">
            <AlarmClockIcon aria-hidden className="size-4 shrink-0 @min-[37rem]/clock:size-3.5" />
            {m.server_daily_reset({ time: dailyRefreshTime })}
          </dt>
          <dd className="shrink-0">
            {countdown
              .split(/(\d+)/)
              .map((part, index) => (index % 2 === 1 ? <strong key={index}>{part}</strong> : part))}
          </dd>
        </dl>
      </div>
    </div>
  );
}
