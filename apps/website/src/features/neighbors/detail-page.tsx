import { m } from "@/paraglide/messages.js";
import { DetailPage, type DetailSection } from "@/features/wiki-pages/detail-page/detail-page";
import { DetailTitleMetadata } from "@/features/wiki-pages/detail-page/detail-fields";
import { useResource } from "@/features/resources/use-resource";
import type { loadNeighborDetail } from "./detail";
import { neighborPlaceFields, neighborProfileFields } from "./overview-fields";
import { ResourceImage } from "@/features/resources/resource-image";
import { NeighborPreferences } from "./preferences";
import { NeighborStories } from "./reading";
import { NeighborFriendshipSection } from "./friendship-section";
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
  if (neighbor.house?.stages.length)
    sections.push({
      id: "house",
      title: m.house(),
      content: <NeighborHouseSection stages={neighbor.house.stages} />,
    });
  if (neighbor.friendshipLevels.length)
    sections.push({
      id: "friendship",
      title: m.friendship(),
      content: <NeighborFriendshipSection levels={neighbor.friendshipLevels} />,
    });
  if (neighbor.stories.length)
    sections.push({
      id: "stories",
      title: m.neighbor_stories(),
      content: <NeighborStories stories={neighbor.stories} />,
    });
  return (
    <DetailPage
      overviewId="overview"
      titleId="neighbor-heading"
      title={neighbor.name}
      titleMetadata={
        <DetailTitleMetadata id={neighbor.id} category={m.nav_neighbors()}>
          {neighbor.bodyType ? `${neighbor.bodyType}体型` : "体型资料暂未收录"}
        </DetailTitleMetadata>
      }
      image={
        <ResourceImage
          image={neighbor.portrait?.image ?? null}
          alt={`${neighbor.name}的${neighbor.portrait?.label ?? "肖像"}`}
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
