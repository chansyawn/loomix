import { m } from "@/paraglide/messages.js";
import { site } from "@/features/site-info/site";
import { SiteMark } from "@/features/site-info/site-mark";
import { SiteNoticeFooter } from "@/features/site-info/site-notice";
import { NeighborBirthdays } from "./neighbor-birthdays";
import { DesktopGrid } from "./desktop-grid";
import styles from "./home.module.css";

export function HomePage() {
  return (
    <div className="@container/home mx-auto max-w-6xl pt-2 pb-6">
      <header className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-1">
        <SiteMark className="-mx-3 size-18 max-w-none @xl/home:row-span-2 @xl/home:size-22" />
        <div className="text-balance @xl/home:self-end">
          <span className="block w-fit text-xs tracking-wider text-muted-foreground select-all">
            {site.domain}
          </span>
          <h1 className="font-heading text-2xl font-bold wrap-anywhere @xl/home:text-3xl">
            <span className="journal-marker">{m.site_name()}</span>
          </h1>
        </div>
        <p className="col-span-full text-sm text-balance text-muted-foreground @xl/home:col-span-1 @xl/home:self-start">
          {m.home_tagline()}
        </p>
      </header>
      <div className={styles.layout}>
        <DesktopGrid />
        <NeighborBirthdays />
      </div>
      <SiteNoticeFooter />
    </div>
  );
}
