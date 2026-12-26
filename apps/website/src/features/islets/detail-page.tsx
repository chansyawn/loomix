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
import { isletDetailImageAspect, type IsletDetail } from "@/features/starsea/view";
import { LandingLevels } from "@/features/starsea/flower-levels";
import { HangoutRewardsLink } from "@/features/handbook/activities/hangouts/links";
import { NeighborAvatars } from "@/features/neighbors/avatar-link";
import { IsletTime } from "@/features/starsea/islet-time";
import { IsletCreature, IsletSpawnWeights } from "./creature-spawns";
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
  if (islet.specialties?.length)
    sections.push({
      id: "specialties",
      title: m.islet_specialty_heading(),
      hint: <IsletCountHint />,
      relations: islet.specialties.map((item) => ({
        key: item.id,
        name: item.name,
        aliases: item.aliases,
        content: (
          <GameplayRelationItem
            name={item.name}
            note={`${item.group.label} · ${m.islet_count({ count: item.explorationCount })}`}
            rarity={item.rarity}
            media={cardFaceMedia(item.image, item.card?.face)}
            destination={relatedItemLocation(item)}
          />
        ),
      })),
    });
  if (islet.mineralSpawns.length)
    sections.push({
      id: "mineral-spawns",
      title: m.starsea_deposits(),
      renderChapter: (heading) => <MineralSpawns {...heading} groups={islet.mineralSpawns} />,
    });
  if (islet.creatures?.length)
    sections.push({
      id: "creatures",
      title: m.nav_creatures(),
      hint: !islet.specialties?.length && <IsletCountHint />,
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
              value: islet.levelWeights.length ? <LandingLevels islet={islet} /> : null,
            },
          ],
        },
        { title: m.related_entries(), fields: neighborFields },
      ]}
      sections={sections}
    />
  );
}
