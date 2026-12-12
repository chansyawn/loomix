import { m } from "@/paraglide/messages.js";
import { DetailTitleMetadata } from "@/features/wiki-pages/detail-page/detail-fields";
import { DetailPage, type DetailSection } from "@/features/wiki-pages/detail-page/detail-page";
import { omnidexRelationEntry } from "../omnidex/detail-relations";
import { textField, quantityField } from "@/features/wiki-pages/detail-page/field-model";
import { ResourceImage } from "@/features/resources/resource-image";
import { VignetteRequirements } from "./requirements";
import { VignettePlacementRules } from "./placement-reference";
import type { VignetteDetail } from "./view";
import { NeighborAvatars } from "@/features/neighbors/avatar-link";

export function VignetteDetailPage({ entry }: { entry: VignetteDetail }) {
  const sections: DetailSection[] = [
    {
      id: "vignette-requirements",
      title: m.vignette_requirements(),
      content: (
        <>
          {entry.taskPlacementHints.map((hint) => (
            <p key={hint} className="mb-3 text-sm whitespace-pre-line">
              <span className="font-medium">{m.quest_location()} </span>
              {hint}
            </p>
          ))}
          <VignettePlacementRules rules={entry.unassignedItemRules} />
          <VignetteRequirements requirements={entry.requirements} />
        </>
      ),
    },
  ];
  return (
    <DetailPage
      imageAspect="aspect-2/1"
      image={
        <ResourceImage
          image={entry.image}
          alt={entry.name}
          variant="cover"
          eager
          className="aspect-2/1"
        />
      }
      title={entry.name}
      titleMetadata={
        <DetailTitleMetadata id={entry.id} category={m.nav_vignettes()}>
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
            },
            {
              kind: "entries",
              label: m.related_creature(),
              value: entry.creature ? [omnidexRelationEntry(entry.creature)] : [],
              anchor: "related-creatures",
            },
          ],
        },
      ]}
      sections={sections}
    />
  );
}
