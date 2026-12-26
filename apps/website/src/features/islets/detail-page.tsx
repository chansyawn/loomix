import { m } from "@/paraglide/messages.js";
import { regionSeasonEnded, useRegionSeasonTime } from "@/features/seasons/calendar";
import { SeasonIcons } from "@/features/seasons/marks";
import { TagLink } from "@/features/entry-relations/links";
import { DetailPage, type DetailSection } from "@/features/wiki-pages/detail-page/detail-page";
import { DetailTitleMetadata } from "@/features/wiki-pages/detail-page/detail-fields";
import { GameplayRelationItem } from "@/features/entry-relations/gameplay-relation-item";
import { relatedItemLocation } from "@/features/omnidex/entry-location";
import { DetailPhoto } from "@/features/wiki-pages/detail-page/artwork";
import { cardFaceMedia } from "@/features/resources/card-face-image";
import { IsletIcon } from "@/features/starsea/islet-icon";
import { isletMapLocation } from "@/features/starsea/search";
import {
  isletDetailImageAspect,
  levelProbabilities,
  type IsletDetail,
} from "@/features/starsea/view";
import { getLocale } from "@/paraglide/runtime.js";
import { NeighborAvatars } from "@/features/neighbors/avatar-link";

export function IsletDetailPage({
  islet,
  initialTime,
}: {
  islet: IsletDetail;
  initialTime: number;
}) {
  const now = useRegionSeasonTime(initialTime);
  const imageAspect = isletDetailImageAspect(islet.illustrated);
  const percent = new Intl.NumberFormat(getLocale(), {
    style: "percent",
    maximumFractionDigits: 2,
  });
  const levels = [
    m.islet_normal(),
    m.islet_rich(),
    m.islet_abundant(),
    m.number_level({ level: 4 }),
  ];
  const galaxies = [...new Set(islet.regions.map(({ galaxyName }) => galaxyName))];
  const sections: DetailSection[] = [];
  for (const [id, title, items] of [
    ["specialties", m.islet_specialty_heading(), islet.specialties],
    ["creatures", m.nav_creatures(), islet.creatures],
  ] as const) {
    if (items?.length)
      sections.push({
        id,
        title,
        hint: sections.length === 0 ? m.islet_count_hint() : undefined,
        relations: items.map((item) => ({
          key: item.id,
          name: item.name,
          group: id === "creatures" ? item.group : null,
          aliases: item.aliases,
          content: (
            <GameplayRelationItem
              itemId={item.id}
              name={item.name}
              note={[
                id === "specialties" && item.group?.label,
                m.islet_count({ count: item.explorationCount }),
              ]
                .filter(Boolean)
                .join(" · ")}
              rarity={item.rarity}
              media={cardFaceMedia(item.image, item.card?.face)}
              destination={relatedItemLocation(item)}
            />
          ),
        })),
      });
  }
  return (
    <DetailPage
      imageAspect={imageAspect}
      image={<DetailPhoto image={islet.image} alt={islet.name} />}
      title={islet.name}
      titleLeading={islet.icon && <IsletIcon image={islet.icon} className="size-8" />}
      titleMetadata={
        <DetailTitleMetadata
          category={islet.explorationRegions.length ? m.islet_explorable() : m.islet_encounter()}
        >
          {galaxies.length
            ? galaxies.map((galaxy) => m.galaxy_name({ name: galaxy })).join(m.list_separator())
            : m.galaxy_unknown()}
        </DetailTitleMetadata>
      }
      fieldGroups={[
        {
          title: m.basic_info(),
          fields: [
            {
              kind: "content",
              label: m.islet_region(),
              wide: true,
              value: (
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
                              regionSeasonEnded(region, now) &&
                              ` · ${m.season_ended()}`}
                          </span>
                          <NeighborAvatars neighbors={region.neighbors} />
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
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
              wide: true,
              value: islet.levelWeights.length ? (
                <ul className="flex flex-wrap gap-x-4 gap-y-1 py-1 tabular-nums">
                  {levelProbabilities(islet.levelWeights).map((chance, index) => (
                    <li key={index}>
                      {levels[index]} {percent.format(chance)}
                    </li>
                  ))}
                </ul>
              ) : null,
            },
          ],
        },
      ]}
      sections={sections}
    />
  );
}
