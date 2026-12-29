import type { GuideInput } from "@loomix/schema/life-guide";
import type { GuideView } from "@loomix/schema/website-resources";
import { m } from "@/paraglide/messages.js";
import { resolveGuideLinks, type GuideTarget } from "./guide-pages";
import { HandbookLink } from "./handbook-link";
import { guideLocation } from "./life-guide/location";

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
      {links.map(({ id, title }) => (
        <HandbookLink key={id} destination={guideLocation(id)} label={title} />
      ))}
    </div>
  );
}
