import { lazy, Suspense } from "react";
import { SiteNoticeFooter } from "../layout/site-notice";
import { IntroSearch } from "./intro-search";
import { OmnidexShortcuts } from "./shortcuts";

const HomeCalendar = lazy(async () => ({
  default: (await import("../calendar/home-calendar")).HomeCalendar,
}));

export function HomePage() {
  return (
    <div className="grid gap-8 pb-6">
      <IntroSearch />
      <OmnidexShortcuts />
      <Suspense fallback={null}>
        <HomeCalendar />
      </Suspense>
      <SiteNoticeFooter />
    </div>
  );
}
