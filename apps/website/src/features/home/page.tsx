import { ScriptOnce, useHydrated, useLoaderData } from "@tanstack/react-router";
import { useMinuteTime } from "@/lib/use-minute-time";
import { m } from "@/paraglide/messages.js";
import { initialGameServerScript, useGameServer } from "@/features/game-server/use-game-server";
import { site } from "@/features/site-info/site";
import { SiteMark } from "@/features/site-info/site-mark";
import { SiteNoticeFooter } from "@/features/site-info/site-notice";
import { DesktopGrid } from "./desktop-grid";
import { NeighborBirthdays } from "./neighbor-birthdays";
import { ServerPanel } from "./server-panel";
import { HomeMarket } from "./market";
import { serverClock } from "./server-clock";
import styles from "./home.module.css";

export function HomePage() {
  const { now } = useLoaderData({ from: "/" });
  const hydrated = useHydrated();
  const server = useGameServer();
  const clock = serverClock(server, useMinuteTime({ initialTime: now }));
  return (
    <div
      className="@container/home mx-auto max-w-6xl pt-2 pb-6"
      data-initial-server={hydrated ? undefined : server}
      suppressHydrationWarning
    >
      {import.meta.env.SSR && <ScriptOnce>{initialGameServerScript()}</ScriptOnce>}
      <header className="mb-3 flex items-center gap-2 @3xl/home:mb-4 @3xl/home:gap-3">
        <SiteMark className="size-12 shrink-0 @3xl/home:size-14" />
        <div className="min-w-0">
          <div className="flex flex-wrap items-baseline gap-x-3">
            <h1 className="type-page text-balance wrap-anywhere">
              <span className="journal-marker">{m.site_name()}</span>
            </h1>
            <span className="type-caption tracking-wider text-muted-foreground select-all @max-lg/home:hidden">
              {site.domain}
            </span>
          </div>
          <p className="type-body text-balance text-muted-foreground @max-lg/home:text-[0.8125rem]">
            {m.home_tagline()}
          </p>
        </div>
      </header>
      <div className={styles.content}>
        <ServerPanel server={server} clock={clock} />
        <HomeMarket key={server} />
        <DesktopGrid server={server} />
        <NeighborBirthdays today={clock.today} />
      </div>
      <SiteNoticeFooter />
    </div>
  );
}
