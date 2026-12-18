import { m } from "@/paraglide/messages.js";
import { getLocale } from "@/paraglide/runtime.js";
import { useHydrated } from "@tanstack/react-router";
import { ChevronDownIcon, InfoIcon } from "lucide-react";

import { Button } from "@/ui/components/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/ui/components/popover";
import { websiteResourceBinding } from "@/features/resources/views";
import styles from "./site-notice.module.css";

const licenseUrl = "https://creativecommons.org/licenses/by-nc-sa/4.0/";

function SiteNoticeSections() {
  const { gameVersion, dataRevision, resourceRevision, publishedAt } = websiteResourceBinding();
  const hydrated = useHydrated();

  return (
    <>
      <section>
        <h2 className="mb-2 font-heading text-sm font-semibold">{m.client_data()}</h2>
        <div className="flex flex-col gap-2 text-sm/relaxed text-muted-foreground">
          <p>{m.notice_data()}</p>
          <dl className={styles.version}>
            <div>
              <dt>{m.notice_version()}</dt>
              <dd className="font-mono text-foreground">{gameVersion}</dd>
            </div>
            <div>
              <dt>{m.notice_data_revision()}</dt>
              <dd className="font-mono text-foreground">{dataRevision}</dd>
            </div>
            <div>
              <dt>{m.notice_resource_revision()}</dt>
              <dd className="font-mono text-foreground">{resourceRevision}</dd>
            </div>
            {publishedAt && hydrated && (
              <div>
                <dt>{m.notice_published_at()}</dt>
                <dd className="text-foreground tabular-nums">
                  <time dateTime={publishedAt}>
                    {new Intl.DateTimeFormat(getLocale(), {
                      year: "numeric",
                      month: "2-digit",
                      day: "2-digit",
                      hour: "2-digit",
                      minute: "2-digit",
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
            {m.notice_open_data()}{" "}
            <a
              href="https://creativecommons.org/publicdomain/zero/1.0/"
              className="text-foreground underline underline-offset-2"
            >
              CC0 1.0
            </a>
          </p>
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
    <footer className="mt-8">
      <details className="group/notice">
        <summary className="mx-auto flex min-h-10 w-fit cursor-pointer items-center gap-2 rounded-xl px-3 text-sm text-muted-foreground hover:text-foreground">
          <InfoIcon aria-hidden="true" className="size-4 shrink-0" />
          {m.site_notice_label()}
          <ChevronDownIcon
            aria-hidden="true"
            className="size-4 shrink-0 group-open/notice:rotate-180"
          />
        </summary>
        <div className="mx-auto mt-4 grid max-w-3xl gap-4">
          <SiteNoticeSections />
        </div>
      </details>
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
