import type { GuideInput } from "@loomix/schema/life-guide";
import type { GuideView } from "@loomix/schema/website-resources";
import { ChevronRightIcon, PlayIcon } from "lucide-react";
import { EntryLink } from "@/features/entry-relations/links";
import { ResourceImage } from "@/features/resources/resource-image";
import { useResource } from "@/features/resources/use-resource";
import { m } from "@/paraglide/messages.js";
import { cn } from "@/ui/lib/utils";
import { loadGuide } from "./life-guide/data";
import { durationLabel } from "./life-guide/duration";
import { GuideInstructions } from "./life-guide/instructions";
import { PreviewStatus } from "./preview-status";
import { useGuideInput } from "./life-guide/use-guide-input";
import { resolveGuideLinks, type GuideTarget } from "./guide-pages";
import { HandbookLink } from "./handbook-link";
import { guideLocation } from "./life-guide/location";
import { relatedLocation } from "./location";

type GuideLink = ReturnType<typeof resolveGuideLinks>[number];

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

export function GuidePreview({ pages }: { pages: readonly GuideTarget[] }) {
  const guide = useResource(loadGuide);
  const input = useGuideInput();
  const links = guide?.status === "ready" ? resolveGuideLinks(pages, guide.value, input) : [];
  if (!links.length) return <PreviewStatus resource={guide} />;
  return (
    <ul aria-label={m.handbook_related_guides()} className="-mx-2 -my-1.5 grid min-w-0 gap-1">
      {links.map((page) => (
        <li key={page.id} className="min-w-0">
          <EntryLink
            {...guideLocation(page.id)}
            className="control-row grid min-w-0 gap-1.5 rounded-lg px-2 py-1.5 focus-visible:control-focus-inset"
          >
            <span className="flex items-center gap-2 type-name">
              <span className="min-w-0 flex-1">{page.title}</span>
              <ChevronRightIcon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
            </span>
            <span className="flex items-start gap-2">
              <VideoPreview video={page.video} />
              <span
                className={cn(
                  "min-w-0 whitespace-pre-line text-muted-foreground",
                  links.length === 1 ? "line-clamp-5 type-body" : "line-clamp-3 type-caption",
                )}
              >
                <GuideInstructions body={page.body} />
              </span>
            </span>
          </EntryLink>
        </li>
      ))}
    </ul>
  );
}

export function RelatedGuides({
  pages,
  guide,
  input,
}: {
  pages: readonly GuideTarget[];
  guide: GuideView;
  input: GuideInput;
}) {
  const links = resolveGuideLinks(pages, guide, input);
  if (!links.length) return null;
  return (
    <div className="grid justify-items-start gap-2 border-t border-dashed pt-3">
      <h3 className="type-caption text-muted-foreground">{m.handbook_related_guides()}</h3>
      {links.map(({ id, title, video }) => (
        <HandbookLink
          key={id}
          destination={relatedLocation(guideLocation(id))}
          label={title}
          preview={video ? <VideoPreview video={video} /> : undefined}
        />
      ))}
    </div>
  );
}
