import { m } from "@/paraglide/messages.js";
import { getLocale } from "@/paraglide/runtime.js";
import { useHydrated } from "@tanstack/react-router";
import { InfoIcon } from "lucide-react";

import { SidebarToolButton } from "@/features/site-shell/sidebar-tool-button";
import { useSidebar } from "@/ui/components/sidebar";
import { Popover, PopoverContent, PopoverTrigger } from "@/ui/components/popover";
import { cn } from "@/ui/lib/utils";
import { linkPressProps, textLinkClass } from "@/features/entry-relations/links";
import { websiteResourceBinding } from "@/features/resources/views";
import styles from "./site-notice.module.css";

const licenseUrl = "https://creativecommons.org/licenses/by-nc-sa/4.0/";
const licenseLinkClass = cn(
  textLinkClass,
  "text-foreground hover:text-link focus-visible:text-link focus-visible:decoration-current motion-safe:transition-colors pressed:text-link pressed:decoration-current pressed:decoration-2",
);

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
              {...linkPressProps}
              className={licenseLinkClass}
            >
              CC0 1.0
            </a>
          </p>
          <p>
            {m.notice_license()}{" "}
            <a href={licenseUrl} {...linkPressProps} className={licenseLinkClass}>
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
    <footer
      aria-label={m.site_notice_label()}
      className="grid gap-6 @min-[48rem]/home:grid-cols-[2fr_3fr]"
    >
      <SiteNoticeSections />
    </footer>
  );
}

export function SiteNoticePopover() {
  const { isMobile, state } = useSidebar();
  return (
    <Popover>
      <PopoverTrigger
        openOnHover={!isMobile && state === "expanded"}
        render={<SidebarToolButton label={m.site_notice_label()} title="" />}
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
