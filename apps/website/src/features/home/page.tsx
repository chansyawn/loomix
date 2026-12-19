import mark from "@/assets/home/mark.webp";
import { m } from "@/paraglide/messages.js";
import { site } from "@/features/site-info/site";
import { SiteNoticeFooter } from "@/features/site-info/site-notice";
import { NeighborBirthdays } from "./neighbor-birthdays";
import { DesktopGrid } from "./desktop-grid";
import styles from "./home.module.css";

export function HomePage() {
  return (
    <div className="@container/home mx-auto max-w-6xl pt-2 pb-6">
      <header className="flex items-center gap-3">
        <img
          src={mark}
          alt=""
          className={`${styles.mark} size-16 shrink-0 -rotate-6 object-contain journal-sticker @xl/home:size-22`}
        />
        <div className="min-w-0 text-balance">
          <div className="flex flex-wrap items-baseline gap-x-3">
            <h1 className="font-heading text-2xl font-bold wrap-anywhere @xl/home:text-3xl">
              <span className="journal-marker">{m.site_name()}</span>
            </h1>
            <span className="text-sm text-muted-foreground select-all">{site.domain}</span>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">{m.home_tagline()}</p>
        </div>
      </header>
      <div className={styles.layout}>
        <DesktopGrid />
        <NeighborBirthdays />
      </div>
      <SiteNoticeFooter />
    </div>
  );
}
