import mark from "@/assets/home/mark.webp";
import { m } from "@/paraglide/messages.js";
import { SiteNoticeFooter } from "@/features/site-info/site-notice";
import { DesktopGrid } from "./desktop-grid";

export function HomePage() {
  return (
    <div className="grid gap-6 pb-4">
      <header className="flex items-center gap-3">
        <img
          src={mark}
          alt=""
          className="size-12 shrink-0 -rotate-6 object-contain journal-sticker md:size-14"
        />
        <div className="min-w-0 text-balance">
          <h1 className="font-heading text-xl font-bold md:text-2xl">
            <span className="journal-marker">{m.site_name()}</span>
          </h1>
          <p className="text-sm break-keep text-muted-foreground">{m.home_tagline()}</p>
        </div>
      </header>
      <DesktopGrid />
      <SiteNoticeFooter />
    </div>
  );
}
