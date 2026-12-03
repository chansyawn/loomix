import mark from "@/assets/home/mark.webp";
import { site } from "@/features/site-info/site";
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
          <h1 className="font-heading text-2xl font-bold">{site.name}</h1>
          <p className="text-sm text-muted-foreground">《星布谷地》非官方 Wiki · 图鉴与工具</p>
        </div>
        {today && (
          <time dateTime={today.toString()} className="text-right text-sm text-muted-foreground">
            {today.toLocaleString("zh-CN", { month: "long", day: "numeric" })}
            <br />
            {today.toLocaleString("zh-CN", { weekday: "long" })}
          </time>
        )}
      </header>
      <DesktopGrid />
      <SiteNoticeFooter />
    </div>
  );
}
