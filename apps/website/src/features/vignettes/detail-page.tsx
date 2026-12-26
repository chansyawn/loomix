import { m } from "@/paraglide/messages.js";
import { DetailTitleMetadata } from "@/features/wiki-pages/detail-page/detail-fields";
import { DetailPage, type DetailSection } from "@/features/wiki-pages/detail-page/detail-page";
import { omnidexRelationEntry } from "@/features/omnidex/entry-detail/relation-fields";
import { vignetteRequirementsAnchor } from "@/features/omnidex/entry-location";
import { textField, quantityField } from "@/features/wiki-pages/detail-page/field-model";
import { DetailPhoto } from "@/features/wiki-pages/detail-page/artwork";
import { vignetteGuides } from "./guides";
import { VignetteRequirements } from "./requirements";
import { VignettePlacementRules } from "./placement-reference";
import type { VignetteDetail } from "./view";
import { NeighborAvatars } from "@/features/neighbors/avatar-link";

export function VignetteDetailPage({ entry }: { entry: VignetteDetail }) {
  const sections: DetailSection[] = [
    {
      id: vignetteRequirementsAnchor,
      title: m.vignette_requirements(),
      guides: vignetteGuides(entry),
      count: entry.requirements.length,
      content: (
        <>
          <VignettePlacementRules rules={entry.unassignedItemRules} />
          <VignetteRequirements requirements={entry.requirements} />
        </>
      ),
    },
  ];
  return (
    <DetailPage
      imageAspect="aspect-2/1"
      image={<DetailPhoto image={entry.image} alt={entry.name} />}
      title={entry.name}
      titleMetadata={
        <DetailTitleMetadata category={m.nav_vignettes()}>
          {m.readable_stars({ stars: entry.stars })}
        </DetailTitleMetadata>
      }
      fieldGroups={[
        {
          title: m.basic_info(),
          fields: [quantityField(m.size(), entry.size), textField(m.terrain(), entry.terrain)],
        },
        {
          title: m.related_entries(),
          fields: [
            {
              kind: "content",
              label: m.related_neighbor(),
              value: entry.neighbor ? <NeighborAvatars neighbors={[entry.neighbor]} /> : null,
              anchor: "related-neighbors",
              highlightAnchor: true,
            },
            {
              kind: "entries",
              label: m.related_creature(),
              value: entry.creature ? [omnidexRelationEntry(entry.creature)] : [],
              anchor: "related-creatures",
              highlightAnchor: true,
            },
          ],
        },
      ]}
      sections={sections}
    />
  );
}
