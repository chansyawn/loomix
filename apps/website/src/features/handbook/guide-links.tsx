import type { GuideInput } from "@loomix/schema/life-guide";
import type { GuideView } from "@loomix/schema/website-resources";
import { Link } from "@tanstack/react-router";
import { BookOpenIcon, ChevronDownIcon, ChevronRightIcon, PlayIcon } from "lucide-react";
import { useContext } from "react";
import { createPortal } from "react-dom";
import { ResourceImage } from "@/features/resources/resource-image";
import { useResource } from "@/features/resources/use-resource";
import { readWebsiteView } from "@/features/resources/views";
import { HeaderAction } from "@/features/site-shell/header-action";
import { HeaderActionsContext } from "@/features/site-shell/header-actions";
import { m } from "@/paraglide/messages.js";
import { Button } from "@/ui/components/button";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@/ui/components/popover";
import { durationLabel } from "./life-guide/duration";
import { duplicateTitleExcerpts } from "./life-guide/page-text";
import { useGuideInput } from "./life-guide/use-guide-input";
import { resolveGuideLinks, type GuideTarget } from "./guide-pages";
import { guideLocation, relatedLocation } from "./location";

type GuideLink = ReturnType<typeof resolveGuideLinks>[number];

type GuideLinksProps = {
  pages: readonly GuideTarget[];
  header?: boolean;
  handbook?: { guide: GuideView; input: GuideInput };
};

function loadGuide() {
  return readWebsiteView<GuideView>("handbook/guide");
}

// 手册内复用当前资料。多条关联只在目录展开后读取指南视图。
function useGuide(guide?: GuideView) {
  const resource = useResource(guide ? undefined : loadGuide);
  return {
    guide: guide ?? (resource?.status === "ready" ? resource.value : undefined),
    retry: resource?.status === "error" ? resource.retry : undefined,
  };
}

function VideoPreview({ video }: Pick<GuideLink, "video">) {
  if (!video) return null;
  return (
    <span className="relative aspect-video w-20 shrink-0 overflow-hidden rounded-md bg-muted">
      <ResourceImage
        image={video.poster}
        alt=""
        variant="cover"
        className="aspect-auto size-full"
      />
      <span className="absolute inset-e-1 bottom-1 inline-flex items-center gap-0.5 rounded-full bg-primary px-1.5 type-caption text-primary-foreground tabular-nums">
        <PlayIcon aria-hidden className="size-3 fill-current" />
        {durationLabel(video.durationMs)}
      </span>
    </span>
  );
}

function destination(id: number, handbook: GuideLinksProps["handbook"]) {
  const target = guideLocation(id);
  return handbook ? relatedLocation(target) : target;
}

function SingleGuide({ pages, header, handbook }: GuideLinksProps) {
  const { guide } = useGuide(handbook?.guide);
  const input = useGuideInput(handbook?.input);
  const page = guide && resolveGuideLinks(pages, guide, input)[0];
  const target = destination(pages[0]!.id, handbook);
  const label = page?.title ?? m.nav_life_guide();
  if (header)
    return (
      <HeaderAction label={label} nativeButton={false} role="link" render={<Link {...target} />}>
        <BookOpenIcon aria-hidden />
      </HeaderAction>
    );
  return (
    <Link {...target} className="chapter-link gap-1.5 text-start hyphens-auto">
      {handbook && page?.video ? (
        <VideoPreview video={page.video} />
      ) : (
        <BookOpenIcon aria-hidden className="size-4 shrink-0" />
      )}
      {label}
      <ChevronRightIcon aria-hidden className="size-4 shrink-0" />
    </Link>
  );
}

function GuideDirectory({ pages, handbook }: GuideLinksProps) {
  const { guide, retry } = useGuide(handbook?.guide);
  const input = useGuideInput(handbook?.input);
  if (retry)
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 p-2">
        <p role="status" className="type-body text-muted-foreground">
          {m.handbook_error()}
        </p>
        <Button size="sm" onClick={retry}>
          {m.retry()}
        </Button>
      </div>
    );
  if (!guide)
    return (
      <p role="status" className="px-2 py-3 type-body">
        {m.loading()}
      </p>
    );
  const links = resolveGuideLinks(pages, guide, input);
  const excerpts = duplicateTitleExcerpts(links);
  return (
    <ul className="grid gap-0.5">
      {links.map(({ id, title, video }) => (
        <li key={id}>
          <Link
            {...destination(id, handbook)}
            className="control-row flex min-h-10 items-center gap-2 rounded-lg p-2 type-body wrap-anywhere hyphens-auto focus-visible:control-focus-inset"
          >
            <VideoPreview video={video} />
            <span className="min-w-0 flex-1">
              {title}
              {excerpts.has(id) && (
                <span className="line-clamp-2 type-caption text-muted-foreground">
                  {excerpts.get(id)}
                </span>
              )}
            </span>
            <ChevronRightIcon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function GuideLinks(props: GuideLinksProps) {
  const portal = useContext(HeaderActionsContext);
  if (!props.pages.length || (props.header && !portal)) return null;
  const label = m.handbook_related_guides();
  const content =
    props.pages.length === 1 ? (
      <SingleGuide {...props} />
    ) : (
      <Popover>
        {props.header ? (
          <PopoverTrigger
            render={
              <HeaderAction label={label}>
                <BookOpenIcon aria-hidden />
              </HeaderAction>
            }
          />
        ) : (
          <PopoverTrigger>
            <span className="chapter-link gap-1.5 text-start hyphens-auto">
              <BookOpenIcon aria-hidden className="size-4 shrink-0" />
              {label}
              <ChevronDownIcon aria-hidden className="size-4 shrink-0" />
            </span>
          </PopoverTrigger>
        )}
        <PopoverContent size="sm" align={props.header ? "end" : "start"} className="w-88">
          <PopoverTitle className="sr-only">{label}</PopoverTitle>
          <GuideDirectory {...props} />
        </PopoverContent>
      </Popover>
    );
  return props.header && portal ? createPortal(content, portal) : content;
}
