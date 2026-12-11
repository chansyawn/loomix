import { m } from "@/paraglide/messages.js";
import { InfoIcon } from "lucide-react";

import { Button } from "@/ui/components/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/ui/components/popover";
import { useDataSourceVersion } from "./data-source-version";

const licenseUrl = "https://creativecommons.org/licenses/by-nc-sa/4.0/deed.zh-hans";

function SiteNoticeSections() {
  const gameVersion = useDataSourceVersion();

  return (
    <>
      <section>
        <h2 className="mb-2 font-heading text-sm font-semibold">{m.client_data()}</h2>
        <div className="flex flex-col gap-2 text-sm/relaxed text-muted-foreground">
          <p>{m.notice_data()}</p>
          {gameVersion && (
            <p>
              {m.notice_version()}{" "}
              <code className="rounded-sm bg-muted px-1 py-0.5 font-mono text-xs whitespace-nowrap text-foreground">
                {gameVersion}
              </code>
            </p>
          )}
          <p>{m.notice_unreleased()}</p>
        </div>
      </section>
      <section>
        <h2 className="mb-2 font-heading text-sm font-semibold">{m.site_notice()}</h2>
        <div className="flex flex-col gap-2 text-sm/relaxed text-muted-foreground">
          <p>{m.notice_about({ site: m.site_name() })}</p>
          <p>{m.notice_assets()}</p>
          <p>
            {m.notice_license()}{" "}
            <a href={licenseUrl} className="text-foreground underline underline-offset-2">
              CC BY-NC-SA 4.0
            </a>
          </p>
        </div>
      </section>
    </>
  );
}

export function SiteNoticeFooter() {
  return (
    <footer aria-label={m.site_notice_label()} className="grid gap-4 border-t border-border pt-5">
      <SiteNoticeSections />
    </footer>
  );
}

export function SiteNoticePopover() {
  return (
    <Popover>
      <PopoverTrigger
        aria-label={m.site_notice_label()}
        openOnHover
        render={<Button variant="ghost" size="icon" />}
      >
        <InfoIcon aria-hidden="true" />
      </PopoverTrigger>
      <PopoverContent
        aria-label={m.site_notice_label()}
        side="top"
        align="start"
        sideOffset={8}
        className="max-h-(--available-height) w-[min(24rem,var(--available-width))] overflow-y-auto"
      >
        <SiteNoticeSections />
      </PopoverContent>
    </Popover>
  );
}
