import { m } from "@/paraglide/messages.js";
import { InfoIcon } from "lucide-react";
import { Button } from "@/ui/components/button";
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "@/ui/components/popover";
import { DetailPage, type DetailSection } from "@/features/wiki-pages/detail-page/detail-page";
import {
  DetailTitleMetadata,
  type DetailField,
} from "@/features/wiki-pages/detail-page/detail-fields";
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
import { formatProbability } from "@/features/localization/probability";
import { HangoutRewardsLink } from "@/features/handbook/activities/hangouts/links";
import { NeighborAvatars } from "@/features/neighbors/avatar-link";
import { SpawnSummary } from "@/features/starsea/spawn-comparison";
import { IsletCreatureChapter } from "./creature-spawns";
import { MineralSpawns } from "./mineral-spawns";

function IsletCountHint() {
  return (
    <Popover>
      <PopoverTrigger render={<Button size="sm" iconOnly aria-label={m.islet_exploration()} />}>
        <InfoIcon />
      </PopoverTrigger>
      <PopoverContent>
        <PopoverHeader>
          <PopoverTitle>{m.islet_exploration()}</PopoverTitle>
          <PopoverDescription>{m.islet_count_hint()}</PopoverDescription>
        </PopoverHeader>
      </PopoverContent>
    </Popover>
  );
}

export function IsletDetailPage({ islet }: { islet: IsletDetail }) {
  const imageAspect = isletDetailImageAspect(islet.illustrated);
  const levels = [
    m.islet_normal(),
    m.islet_rich(),
    m.islet_abundant(),
    m.number_level({ level: 4 }),
  ];
  const galaxies = [...new Set(islet.regions.map(({ galaxyName }) => galaxyName))];
  const encounters = islet.regions.filter((region) => region.neighbors.length);
  const neighborFields = encounters.map<DetailField>((region, index) => ({
    kind: "content",
    wide: true,
    label:
      islet.regions.length > 1
        ? m.encounter_in_region({ region: region.name })
        : m.encounter_neighbors(),
    anchor: region.encounterAnchor,
    highlightAnchor: true,
    value: (
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <NeighborAvatars neighbors={region.neighbors} />
        {index === encounters.length - 1 && <HangoutRewardsLink label={m.hangout_view_rewards()} />}
      </div>
    ),
  }));
  const sections: DetailSection[] = [];
  const spawnRegions = islet.resources.filter(({ groups }) => groups.length);
  for (const [id, title, items] of [
    ["specialties", m.islet_specialty_heading(), islet.specialties],
    ["creatures", m.nav_creatures(), islet.creatures],
  ] as const) {
    if (id === "creatures" && spawnRegions.length) {
      sections.push({
        id,
        title,
        renderChapter: (heading) => <IsletCreatureChapter {...heading} islet={islet} />,
      });
      continue;
    }
    if (items?.length)
      sections.push({
        id,
        title,
        hint: sections.length === 0 && <IsletCountHint />,
        relations: items.map((item) => ({
          key: item.id,
          name: item.name,
          group: id === "creatures" ? item.group : null,
          aliases: item.aliases,
          content: (
            <GameplayRelationItem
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
  if (islet.mineralSpawns.length)
    sections.push({
      id: "mineral-spawns",
      title: m.starsea_mineral_spawns(),
      renderChapter: (heading) => <MineralSpawns {...heading} groups={islet.mineralSpawns} />,
    });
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
              kind: "tags",
              label: m.islet_region(),
              value: islet.regions.map(({ id, name }) => ({
                key: id,
                name,
                destination: isletMapLocation(id, islet.id),
              })),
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
                      {levels[index]} {formatProbability(chance)}
                    </li>
                  ))}
                </ul>
              ) : null,
            },
            {
              kind: "content",
              label: m.starsea_creature_spawns(),
              wide: true,
              value: spawnRegions.length ? (
                <div className="grid gap-1 py-1">
                  {spawnRegions.map((region) => (
                    <div key={region.id} className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      {spawnRegions.length > 1 && <span>{region.name}</span>}
                      <SpawnSummary resources={region} />
                    </div>
                  ))}
                </div>
              ) : null,
            },
          ],
        },
        { title: m.related_entries(), fields: neighborFields },
      ]}
      sections={sections}
    />
  );
}
