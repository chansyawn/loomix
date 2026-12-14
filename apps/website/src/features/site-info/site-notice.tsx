import { m } from "@/paraglide/messages.js";
import { getLocale } from "@/paraglide/runtime.js";
import { useHydrated } from "@tanstack/react-router";
import { InfoIcon } from "lucide-react";

import { Button } from "@/ui/components/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/ui/components/popover";
import { websiteResourceBinding } from "@/features/resources/views";

const licenseUrl = "https://creativecommons.org/licenses/by-nc-sa/4.0/deed.zh-hans";

function SiteNoticeSections() {
  const { gameVersion, dataRevision, resourceRevision, publishedAt } = websiteResourceBinding();
  const hydrated = useHydrated();

  return (
    <>
      <section>
        <h2 className="mb-2 font-heading text-sm font-semibold">{m.client_data()}</h2>
        <div className="flex flex-col gap-2 text-sm/relaxed text-muted-foreground">
          <p>{m.notice_data()}</p>
          <dl className="grid max-w-sm gap-y-1 rounded-md bg-muted/60 px-3 py-2">
            <div className="flex flex-wrap justify-between gap-x-3">
              <dt>{m.notice_version()}</dt>
              <dd className="font-mono text-foreground">{gameVersion}</dd>
            </div>
            <div className="flex flex-wrap justify-between gap-x-3">
              <dt>{m.notice_data_revision()}</dt>
              <dd className="font-mono text-foreground">{dataRevision}</dd>
            </div>
            <div className="flex flex-wrap justify-between gap-x-3">
              <dt>{m.notice_resource_revision()}</dt>
              <dd className="font-mono text-foreground">{resourceRevision}</dd>
            </div>
            {publishedAt && hydrated && (
              <div className="flex flex-wrap justify-between gap-x-3 border-t pt-1">
                <dt>{m.notice_published_at()}</dt>
                <dd className="text-foreground tabular-nums">
                  <time dateTime={publishedAt}>
                    {new Intl.DateTimeFormat(getLocale(), {
                      dateStyle: "medium",
                      timeStyle: "short",
                    }).format(Date.parse(publishedAt))}
                  </time>
                </dd>
              </div>
            )}
          </dl>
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
