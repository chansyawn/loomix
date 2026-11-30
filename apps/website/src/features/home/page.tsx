import { InfoIcon } from "lucide-react";
import { lazy, Suspense } from "react";
import { Alert, AlertTitle } from "@/ui/components/alert";
import { DataSourceVersion } from "../layout/data-source-version";
import { SiteNoticeFooter } from "../layout/site-notice";
import { IntroSearch } from "./intro-search";
import { CalendarLoading } from "../calendar/calendar-frame";
import { OmnidexShortcuts } from "./shortcuts";

const HomeCalendar = lazy(async () => ({
  default: (await import("../calendar/home-calendar")).HomeCalendar,
}));

export function HomePage() {
  return (
    <>
      <Alert role="alert" className="mb-3">
        <InfoIcon aria-hidden="true" />
        <AlertTitle>
          本站游戏数据来自《星布谷地》
          <DataSourceVersion />
          ，具体内容以实际游戏版本为准。
        </AlertTitle>
      </Alert>
      <div className="grid gap-8 pb-6">
        <IntroSearch />
        <OmnidexShortcuts />
        <Suspense fallback={<CalendarLoading />}>
          <HomeCalendar />
        </Suspense>
        <SiteNoticeFooter />
      </div>
    </>
  );
}
