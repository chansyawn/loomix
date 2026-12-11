import mark from "@/assets/home/mark.webp";
import { getLocale } from "@/paraglide/runtime.js";
import { m } from "@/paraglide/messages.js";
import { useEventClock } from "../events/clock";
import { beijingDay } from "../events/time";
import { SiteNoticeFooter } from "@/features/site-info/site-notice";
import { DesktopGrid } from "./desktop-grid";

export function HomePage() {
  const now = useEventClock();
  const today = now === null ? null : beijingDay(now);
  return (
    <div className="grid gap-6 pb-4">
      <header className="flex items-center gap-3">
        <img src={mark} alt="" className="size-14 shrink-0 object-contain" />
        <div className="flex-1">
          <h1 className="font-heading text-2xl font-bold">{m.site_name()}</h1>
          <p className="text-sm text-muted-foreground">{m.home_tagline()}</p>
        </div>
        {today && (
          <time dateTime={today.toString()} className="text-right text-sm text-muted-foreground">
            {today.toLocaleString(getLocale(), { month: "long", day: "numeric" })}
            <br />
            {today.toLocaleString(getLocale(), { weekday: "long" })}
          </time>
        )}
      </header>
      <DesktopGrid />
      <SiteNoticeFooter />
    </div>
  );
}
