import { m } from "@/paraglide/messages.js";
import { DetailPage, type DetailSection } from "@/features/wiki-pages/detail-page/detail-page";
import { DetailTitleMetadata } from "@/features/wiki-pages/detail-page/detail-fields";
import { useResource } from "@/features/resources/use-resource";
import type { loadNeighborDetail } from "./detail";
import { neighborPlaceFields, neighborProfileFields } from "./overview-fields";
import { ResourceImage } from "@/features/resources/resource-image";
import { NeighborPreferences } from "./preferences";
import { NeighborStories } from "./reading";
import { NeighborBondSection } from "./bond-section";
import { NeighborHouseSection } from "./house-section";

export function NeighborDetailPage({
  neighbor,
  readIslets,
  readVignettes,
}: Awaited<ReturnType<typeof loadNeighborDetail>>) {
  const islets = useResource(readIslets);
  const vignettes = useResource(readVignettes);
  const sections: DetailSection[] = [];
  if (neighbor.preferences.length)
    sections.push({
      id: "preferences",
      title: m.neighbor_preferences(),
      content: <NeighborPreferences preferences={neighbor.preferences} />,
    });
  if (neighbor.bondLevels.length)
    sections.push({
      id: "bond",
      title: m.bond(),
      count: neighbor.bondLevels.length,
      content: <NeighborBondSection levels={neighbor.bondLevels} />,
    });
  if (neighbor.house?.stages.length)
    sections.push({
      id: "house",
      title: m.house(),
      count: neighbor.house.stages.length,
      content: <NeighborHouseSection stages={neighbor.house.stages} />,
    });
  if (neighbor.stories.length)
    sections.push({
      id: "stories",
      title: m.neighbor_stories(),
      count: neighbor.stories.length,
      content: <NeighborStories stories={neighbor.stories} />,
    });
  return (
    <DetailPage
      overviewId="overview"
      titleId="neighbor-heading"
      title={neighbor.name}
      titleMetadata={
        <DetailTitleMetadata category={m.nav_neighbors()}>
          {neighbor.bodyType ? m.neighbor_body_type({ type: neighbor.bodyType }) : m.body_unknown()}
        </DetailTitleMetadata>
      }
      image={
        <ResourceImage
          image={neighbor.portrait?.image ?? null}
          alt={m.neighbor_image({
            name: neighbor.name,
            label: neighbor.portrait?.label ?? m.portrait(),
          })}
          eager
        />
      }
      fieldGroups={[
        {
          title: m.basic_info(),
          fields: neighborProfileFields(neighbor),
        },
        { title: m.related_entries(), fields: neighborPlaceFields(islets, vignettes) },
      ]}
      sections={sections}
    />
  );
}
