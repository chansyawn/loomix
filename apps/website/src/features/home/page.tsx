import { ScriptOnce, useHydrated, useLoaderData } from "@tanstack/react-router";
import { m } from "@/paraglide/messages.js";
import { ServerSwitch } from "@/features/game-server/server-switch";
import { starmigoMarket } from "@/features/game-server/starmigo-market";
import { initialGameServerScript, useGameServer } from "@/features/game-server/use-game-server";
import { site } from "@/features/site-info/site";
import { SiteMark } from "@/features/site-info/site-mark";
import { SiteNoticeFooter } from "@/features/site-info/site-notice";
import { NeighborBirthdays } from "./neighbor-birthdays";
import { DesktopGrid } from "./desktop-grid";
import { ServerPanel } from "./server-panel";
import { useServerClock } from "./use-server-clock";
import styles from "./home.module.css";

export function HomePage() {
  const { now } = useLoaderData({ from: "/" });
  const hydrated = useHydrated();
  const server = useGameServer();
  const market = starmigoMarket(server);
  const clock = useServerClock(server, now);
  return (
    <div
      className="@container/home mx-auto max-w-6xl pt-2 pb-6"
      data-initial-server={hydrated ? undefined : server}
      suppressHydrationWarning
    >
      {import.meta.env.SSR && <ScriptOnce>{initialGameServerScript()}</ScriptOnce>}
      <header className="grid grid-cols-[auto_auto_minmax(0,1fr)] items-center gap-x-2 @xl/home:grid-cols-[auto_minmax(0,1fr)_min(31%,15.5rem)]">
        <SiteMark className="row-span-2 size-13 @xl/home:row-span-3 @xl/home:size-19" />
        <span className="w-fit type-caption tracking-wider text-muted-foreground select-all">
          {site.domain}
        </span>
        <h1 className="col-span-2 type-page text-balance wrap-anywhere @xl/home:col-span-1">
          <span className="journal-marker">{m.site_name()}</span>
        </h1>
        <p className="col-span-full mt-1 type-body text-balance text-muted-foreground @xl/home:col-span-1">
          {m.home_tagline()}
        </p>
        <div
          className={`${styles.serverSwitch} col-start-3 row-start-1 max-w-full justify-self-end @max-xl/home:-mt-2 @xl/home:row-end-4`}
        >
          <ServerSwitch server={server} />
        </div>
      </header>
      <div className={styles.overview}>
        <ServerPanel clock={clock} />
        <a
          {...market.link}
          className={`${styles.market} @container/market journal-shape control-feedback journal-stitch flex min-w-0 items-center gap-2 card-surface px-4 py-2 shadow-paper @min-[43rem]/home:py-3`}
        >
          <img src={market.icon} alt="" className="size-12 shrink-0" />
          <span className="min-w-0 flex-1 wrap-anywhere">
            <span className="flex flex-wrap items-baseline justify-between gap-x-1">
              <span className="type-name text-balance link-label @min-[15rem]/market:type-title">
                {m.starmigo_market()}
              </span>
              <span className="type-caption whitespace-nowrap text-muted-foreground">
                {market.platform} <span aria-hidden="true">↗</span>
              </span>
            </span>
            <span className="block type-caption text-pretty hyphens-auto text-muted-foreground">
              {m.starmigo_market_description()}
            </span>
          </span>
        </a>
      </div>
      <div className={styles.layout}>
        <DesktopGrid />
        <NeighborBirthdays today={clock.today} />
      </div>
      <SiteNoticeFooter />
    </div>
  );
}
