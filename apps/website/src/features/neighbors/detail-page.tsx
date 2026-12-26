import { m } from "@/paraglide/messages.js";
import { DetailPage, type DetailSection } from "@/features/wiki-pages/detail-page/detail-page";
import { DetailTitleMetadata } from "@/features/wiki-pages/detail-page/detail-fields";
import type { NeighborDetailDocument } from "./detail";
import { neighborPlaceFields, neighborProfileFields } from "./overview-fields";
import { DetailSticker } from "@/features/wiki-pages/detail-page/artwork";
import { neighborTone } from "./neighbor-card";
import { SeasonTags } from "@/features/seasons/marks";
import { neighborRewardSections } from "./exclusive-rewards";
import { guidePages } from "@/features/handbook/guide-pages";
import { personalGuide, bondGuides } from "./guides";
import { NeighborPreferences } from "./preferences";
import { NeighborStories } from "./reading";
import { NeighborBondSection } from "./bond-section";
import { NeighborHouseSection } from "./house-section";

export function NeighborDetailPage({
  neighbor,
  islets,
  vignettes,
  rewards,
}: NeighborDetailDocument) {
  const sections: DetailSection[] = [];
  if (neighbor.preferences.length)
    sections.push({
      id: "preferences",
      title: m.neighbor_preferences(),
      guides: [guidePages.preferences, guidePages.wrapping],
      content: <NeighborPreferences preferences={neighbor.preferences} />,
    });
  if (neighbor.bondLevels.length)
    sections.push({
      id: "bond",
      title: m.bond(),
      guides: bondGuides(neighbor.bondLevels),
      count: neighbor.bondLevels.length,
      content: <NeighborBondSection levels={neighbor.bondLevels} exclusive={rewards.exclusive} />,
    });
  sections.push(...neighborRewardSections(rewards, neighbor.name));
  if (neighbor.house?.stages.length)
    sections.push({
      id: "house",
      title: m.house(),
      guides: [
        guidePages.movingIn,
        ...(neighbor.house.stages.some((stage) => stage.upgrade) ? [guidePages.houseUpgrade] : []),
      ],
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
      guides={personalGuide(neighbor)}
      titleMetadata={
        <DetailTitleMetadata category={m.nav_neighbors()}>
          {neighbor.bodyType ? m.neighbor_body_type({ type: neighbor.bodyType }) : m.body_unknown()}
        </DetailTitleMetadata>
      }
      image={
        <DetailSticker
          backdrop={<span className="artwork-swatch" data-tone={neighborTone(neighbor)} />}
          image={neighbor.portrait?.image ?? null}
          alt={m.neighbor_image({
            name: neighbor.name,
            label: neighbor.portrait?.label ?? m.portrait(),
          })}
        />
      }
      fieldGroups={[
        {
          title: m.basic_info(),
          fields: [
            ...neighborProfileFields(neighbor),
            {
              kind: "content",
              label: m.nav_seasons(),
              wide: true,
              value: neighbor.themeSeasons?.length ? (
                <SeasonTags themeSeasons={neighbor.themeSeasons} />
              ) : null,
            },
          ],
        },
        {
          title: m.related_entries(),
          guides:
            islets.islets.length || islets.unconfirmedRegions.length
              ? [guidePages.encounters, guidePages.companions, guidePages.abilities]
              : undefined,
          fields: neighborPlaceFields(islets, vignettes),
        },
      ]}
      sections={sections}
    />
  );
}
