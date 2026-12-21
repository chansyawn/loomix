import { m } from "@/paraglide/messages.js";
import { getLocale } from "@/paraglide/runtime.js";
import { useHydrated } from "@tanstack/react-router";
import { InfoIcon } from "lucide-react";
import type { ReactNode } from "react";

import { SidebarToolButton } from "@/features/site-shell/sidebar-tool-button";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/ui/components/dialog";
import { cn } from "@/ui/lib/utils";
import { linkPressProps, textLinkClass } from "@/features/entry-relations/links";
import { datasetPath } from "@/features/resources/datasets";
import { websiteResourceBinding } from "@/features/resources/views";
import { dataGuide } from "./site";
import styles from "./site-notice.module.css";

function NoticeSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="mb-2 font-heading text-sm font-semibold">{title}</h2>
      <div className="flex flex-col gap-2 text-sm/relaxed text-muted-foreground">{children}</div>
    </section>
  );
}

function ClientData() {
  const { gameVersion, dataRevision, resourceRevision, publishedAt } = websiteResourceBinding();
  const hydrated = useHydrated();

  return (
    <NoticeSection title={m.client_data()}>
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
    </NoticeSection>
  );
}

function OpenData() {
  return (
    <NoticeSection title={m.notice_open_data()}>
      <p>{m.notice_invitation()}</p>
      <p>{m.notice_data_usage()}</p>
      <div className="flex flex-wrap gap-x-4 gap-y-1">
        <a href={datasetPath(getLocale())} download {...linkPressProps} className={textLinkClass}>
          {m.notice_download()}
        </a>
        <a
          href={dataGuide.href}
          hrefLang={dataGuide.hrefLang}
          {...linkPressProps}
          className={textLinkClass}
        >
          {m.notice_guide()}
        </a>
      </div>
    </NoticeSection>
  );
}

function AboutSite() {
  return (
    <>
      <p>{m.notice_about({ site: m.site_name() })}</p>
      <p>{m.notice_assets()}</p>
    </>
  );
}

function SiteRights() {
  return (
    <NoticeSection title={m.notice_rights()}>
      <a
        href="https://creativecommons.org/publicdomain/zero/1.0/"
        {...linkPressProps}
        className={cn(textLinkClass, "w-fit")}
      >
        CC0 1.0
      </a>
      <p>{m.notice_license()}</p>
    </NoticeSection>
  );
}

export function SiteNoticeFooter() {
  return (
    <footer
      aria-label={m.site_notice()}
      className="grid gap-6 @min-[48rem]/home:grid-flow-col @min-[48rem]/home:grid-cols-2 @min-[48rem]/home:grid-rows-[auto_auto]"
    >
      <ClientData />
      <OpenData />
      <NoticeSection title={m.site_notice()}>
        <AboutSite />
      </NoticeSection>
      <SiteRights />
    </footer>
  );
}

export function SiteNoticeDialog() {
  return (
    <Dialog>
      <DialogTrigger render={<SidebarToolButton label={m.site_notice()} />}>
        <InfoIcon aria-hidden="true" />
      </DialogTrigger>
      <DialogContent className="max-h-[calc(100dvh-2rem)] grid-rows-[auto_minmax(0,1fr)] journal-paper sm:max-w-150">
        <DialogTitle className="mr-8">{m.site_notice()}</DialogTitle>
        <div
          tabIndex={0}
          role="region"
          aria-label={m.site_notice()}
          className="flex flex-col gap-6 overflow-y-auto overscroll-contain focus-visible:outline-2 focus-visible:outline-ring"
        >
          <div className="flex flex-col gap-2 text-sm/relaxed text-muted-foreground">
            <AboutSite />
          </div>
          <ClientData />
          <OpenData />
          <SiteRights />
        </div>
      </DialogContent>
    </Dialog>
  );
}
