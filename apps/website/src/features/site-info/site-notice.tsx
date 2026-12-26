import { m } from "@/paraglide/messages.js";
import { getLocale } from "@/paraglide/runtime.js";
import { useLoaderData } from "@tanstack/react-router";
import type { ComponentProps, ReactNode } from "react";

import { DialogContent, DialogTitle } from "@/ui/components/dialog";
import { datasetPath } from "@/features/resources/datasets";
import { websiteResourceBinding } from "@/features/resources/views";
import { dataGuide } from "./site";
import { feedbackCommunity } from "./feedback";

function NoticeSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="mb-2 type-name text-foreground">{title}</h2>
      <div className="flex flex-col gap-2 type-reading">{children}</div>
    </section>
  );
}

export function resourcePublication() {
  const { publishedAt } = websiteResourceBinding();
  if (!publishedAt) return null;
  const label = new Intl.DateTimeFormat(getLocale(), {
    timeZone: "Asia/Shanghai",
    timeZoneName: "shortOffset",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(Date.parse(publishedAt));
  return { publishedAt, label };
}

function ClientData({
  publication = resourcePublication(),
}: {
  publication?: ReturnType<typeof resourcePublication>;
}) {
  const { gameVersion, dataRevision, resourceRevision } = websiteResourceBinding();

  return (
    <NoticeSection title={m.client_data()}>
      <p>{m.notice_data()}</p>
      <dl data-site-version="">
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
        {publication && (
          <div>
            <dt>{m.notice_published_at()}</dt>
            <dd className="text-foreground tabular-nums">
              <time dateTime={publication.publishedAt}>{publication.label}</time>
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
        <a href={datasetPath(getLocale())} download className="inline-link">
          {m.notice_download()}
        </a>
        <a href={dataGuide.href} hrefLang={dataGuide.hrefLang} className="inline-link">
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
      <div className="flex flex-wrap gap-x-4 gap-y-1">
        <a
          href={feedbackCommunity()}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-link"
        >
          {m.feedback_community()}
        </a>
        <a
          href="https://github.com/chansyawn/loomix"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-link"
        >
          GitHub
        </a>
      </div>
    </>
  );
}

function SiteRights() {
  return (
    <NoticeSection title={m.notice_rights()}>
      <a href="https://creativecommons.org/publicdomain/zero/1.0/" className="w-fit inline-link">
        CC0 1.0
      </a>
      <p>{m.notice_license()}</p>
    </NoticeSection>
  );
}

export function SiteNoticeFooter() {
  const { publication } = useLoaderData({ from: "/" });
  return (
    <footer
      aria-label={m.site_notice()}
      className="mt-5 grid gap-6 border-t border-dashed pt-5 wrap-anywhere text-muted-foreground @min-[46rem]/home:mt-7 @min-[46rem]/home:grid-flow-col @min-[46rem]/home:grid-cols-2 @min-[46rem]/home:grid-rows-[auto_auto] @min-[46rem]/home:gap-x-[4cqi] @min-[46rem]/home:pt-6"
    >
      <ClientData publication={publication} />
      <OpenData />
      <NoticeSection title={m.site_notice()}>
        <AboutSite />
      </NoticeSection>
      <SiteRights />
    </footer>
  );
}

export function SiteNoticeDialogContent({
  finalFocus,
}: Pick<ComponentProps<typeof DialogContent>, "finalFocus">) {
  return (
    <DialogContent
      finalFocus={finalFocus}
      className="grid-rows-[auto_minmax(0,1fr)] overflow-hidden sm:max-w-150"
    >
      <DialogTitle>{m.site_notice()}</DialogTitle>
      <div
        tabIndex={0}
        role="region"
        aria-label={m.site_notice()}
        className="flex flex-col gap-6 overflow-y-auto overscroll-contain focus-visible:control-focus-inset"
      >
        <div className="flex flex-col gap-2 type-reading">
          <AboutSite />
        </div>
        <ClientData />
        <OpenData />
        <SiteRights />
      </div>
    </DialogContent>
  );
}
