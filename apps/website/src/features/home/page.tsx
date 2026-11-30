import mark from "@/assets/home/mark.webp";
import { site } from "@/site";
import { useCalendarClock } from "../calendar/clock";
import { beijingDay } from "../events/time";
import { DataSourceVersion } from "../layout/data-source-version";
import { SiteNoticePopover } from "../layout/site-notice";
import { DesktopGrid } from "./desktop-grid";

export function HomePage() {
  const now = useCalendarClock();
  const today = now === null ? null : beijingDay(now);
  return (
    <div className="grid gap-6 pb-4">
      <header className="flex items-center gap-3">
        <img src={mark} alt="" className="size-12 object-contain" />
        <div className="flex-1">
          <h1 className="font-heading text-2xl font-bold">{site.name}</h1>
          <p className="text-sm text-muted-foreground">星布谷地 · 工具与资料</p>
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
      <footer className="flex items-center justify-between border-t pt-2 text-xs text-muted-foreground">
        <span>
          客户端数据 · <DataSourceVersion />
        </span>
        <SiteNoticePopover />
      </footer>
    </div>
  );
}
