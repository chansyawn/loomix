import mark from "@/assets/home/mark.webp";
import cottage from "@/assets/home/cottage.webp";
import { m } from "@/paraglide/messages.js";
import { RecentActivity } from "@/features/events/recent-activity";
import { SiteNoticeFooter } from "@/features/site-info/site-notice";
import { DesktopGrid } from "./desktop-grid";
import styles from "./home.module.css";

export function HomePage() {
  return (
    <div className="@container/home mx-auto flex min-h-full max-w-6xl flex-col pt-2 pb-6">
      <div className={styles.layout}>
        <header className="flex items-center gap-3 self-end">
          <img
            src={mark}
            alt=""
            className="size-12 shrink-0 -rotate-6 object-contain journal-sticker @min-[36rem]/home:size-16"
          />
          <div className="min-w-0 text-balance">
            <h1 className="font-heading text-2xl font-bold wrap-anywhere @min-[36rem]/home:text-3xl">
              <span className="journal-marker">{m.site_name()}</span>
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">{m.home_tagline()}</p>
          </div>
        </header>
        <DesktopGrid />
        <div className={styles.activity}>
          <img src={cottage} alt="" width={1130} height={377} className={styles.cottage} />
          <RecentActivity />
        </div>
      </div>
      <SiteNoticeFooter />
    </div>
  );
}
