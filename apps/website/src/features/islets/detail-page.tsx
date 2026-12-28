import { m } from "@/paraglide/messages.js";
import { regionSeasonEnded, useEndedSeasons } from "@/features/seasons/calendar";
import { SeasonIcons } from "@/features/seasons/marks";
import { EntryLink, TagLink } from "@/features/entry-relations/links";
import { DetailPage, type DetailSection } from "@/features/wiki-pages/detail-page/detail-page";
import { DetailTitleMetadata } from "@/features/wiki-pages/detail-page/detail-fields";
import { GameplayRelationItem } from "@/features/entry-relations/gameplay-relation-item";
import { relatedItemLocation } from "@/features/omnidex/entry-location";
import { DetailPhoto } from "@/features/wiki-pages/detail-page/artwork";
import { cardFaceMedia } from "@/features/resources/card-face-image";
import { IsletIcon } from "@/features/starsea/islet-icon";
import { isletMapLocation } from "@/features/starsea/search";
import { isletDetailImageAspect, type IsletDetail } from "@/features/starsea/view";
import { LandingLevels } from "@/features/starsea/flower-levels";
import { guidePages } from "@/features/handbook/guide-pages";
import { NeighborAvatars } from "@/features/neighbors/avatar-link";
import { IsletTime } from "@/features/starsea/islet-time";
import { IsletCreature, IsletSpawnWeights } from "./creature-spawns";
import { activityLocation } from "@/features/handbook/location";
import { mineralTagId } from "@/features/starsea/spawns";

export function IsletDetailPage({
  islet,
  initialTime,
}: {
  islet: IsletDetail;
  initialTime: number;
}) {
  const ended = useEndedSeasons(initialTime);
  const imageAspect = isletDetailImageAspect(islet.illustrated);
  const galaxies = [...new Set(islet.regions.map(({ galaxyName }) => galaxyName))];
  const hasEncounters = islet.regions.some((region) => region.neighbors.length);
  const sections: DetailSection[] = [];
  const mining = islet.resources.some(({ categories }) =>
    categories.some(({ id }) => id === mineralTagId),
  );
  if (islet.specialties?.length)
    sections.push({
      id: "specialties",
      title: m.islet_specialty_heading(),
      hint: m.islet_count_hint(),
      guides: mining ? [guidePages.mining] : undefined,
      link: mining
        ? { label: m.starsea_view_mining(), destination: activityLocation("mining") }
        : undefined,
      relations: islet.specialties.map((item) => ({
        key: item.id,
        name: item.name,
        aliases: item.aliases,
        content: (
          <GameplayRelationItem
            itemId={item.id}
            name={item.name}
            note={`${item.group.label} · ${m.islet_count({ count: item.explorationCount })}`}
            rarity={item.rarity}
            media={cardFaceMedia(item.image, item.card?.face)}
            destination={relatedItemLocation(item)}
          />
        ),
      })),
    });
  if (islet.creatures?.length)
    sections.push({
      id: "creatures",
      title: m.nav_creatures(),
      hint: islet.specialties?.length ? undefined : m.islet_count_hint(),
      footer: <IsletSpawnWeights islet={islet} />,
      relations: islet.creatures.map((item) => ({
        key: item.id,
        name: item.name,
        group: item.group,
        aliases: item.aliases,
        content: <IsletCreature item={item} islet={islet} />,
      })),
    });
  return (
    <DetailPage
      imageAspect={imageAspect}
      image={<DetailPhoto image={islet.image} alt={islet.name} />}
      title={islet.name}
      titleLeading={islet.icon && <IsletIcon image={islet.icon} className="size-8" />}
      titleMetadata={
        <DetailTitleMetadata
          category={
            <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-1">
              {islet.explorationRegions.length ? m.islet_explorable() : m.islet_encounter()}
              <IsletTime hour={islet.lockedHour} />
            </span>
          }
        >
          {galaxies.length
            ? galaxies.map((galaxy) => m.galaxy_name({ name: galaxy })).join(m.list_separator())
            : m.galaxy_unknown()}
        </DetailTitleMetadata>
      }
      fieldGroups={[
        {
          title: m.basic_info(),
          guides: [
            ...(islet.explorationRegions.length
              ? [guidePages.companions, guidePages.abilities, guidePages.vitality]
              : []),
            ...(hasEncounters ? [guidePages.encounters] : []),
          ],
          fields: [
            {
              kind: "content",
              label: m.islet_region(),
              wide: true,
              value: (
                <>
                  <ul className="grid gap-2">
                    {islet.regions.map((region) => (
                      <li
                        key={region.id}
                        id={region.encounterAnchor}
                        data-anchor-highlight=""
                        tabIndex={-1}
                        className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1"
                      >
                        <div className="flex min-w-0 items-center gap-1">
                          <SeasonIcons themeSeasons={region.themeSeasons} />
                          <TagLink
                            name={region.name}
                            destination={isletMapLocation(region.id, islet.id)}
                          />
                        </div>
                        {region.neighbors.length > 0 && (
                          <div
                            role="group"
                            aria-label={m.encounter_in_region({ region: region.name })}
                            className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1"
                          >
                            <span className="type-caption text-muted-foreground">
                              {m.encounter_neighbors()}
                              {!islet.explorationRegions.includes(region.id) &&
                                regionSeasonEnded(region, ended) &&
                                ` · ${m.season_ended()}`}
                            </span>
                            <NeighborAvatars neighbors={region.neighbors} />
                          </div>
                        )}
                      </li>
                    ))}
                  </ul>
                  {hasEncounters && (
                    <EntryLink
                      {...activityLocation("hangouts")}
                      className="mt-1 w-fit inline-link py-1 type-caption"
                    >
                      {m.hangout_view_rewards()}
                    </EntryLink>
                  )}
                </>
              ),
            },
            {
              kind: "text",
              label: m.islet_condition(),
              value: islet.requiredDistinctVisits
                ? m.islet_visits({ count: islet.requiredDistinctVisits })
                : null,
            },
            {
              kind: "content",
              label: m.islet_odds(),
              hint: m.islet_odds_hint(),
              wide: true,
              value: islet.levelWeights.length ? <LandingLevels islet={islet} /> : null,
            },
          ],
        },
      ]}
      sections={sections}
    />
  );
}
