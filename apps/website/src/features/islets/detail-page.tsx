import { m } from "@/paraglide/messages.js";
import { DetailPage, type DetailSection } from "@/features/wiki-pages/detail-page/detail-page";
import {
  DetailTitleMetadata,
  type DetailField,
} from "@/features/wiki-pages/detail-page/detail-fields";
import { relatedItemLocation } from "@/features/omnidex/entry-location";
import { ResourceImage } from "@/features/resources/resource-image";
import { cardFaceMedia } from "@/features/resources/card-face-image";
import {
  isletDetailImageAspect,
  levelProbabilities,
  type IsletDetail,
} from "@/features/starsea/view";
import { isletCategory } from "@/features/starsea/category";
import { getLocale } from "@/paraglide/runtime.js";
import { NeighborAvatars } from "@/features/neighbors/avatar-link";

export function IsletDetailPage({ islet }: { islet: IsletDetail }) {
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
  const neighborFields = islet.regions.map<DetailField>((region) => ({
    kind: "content",
    label:
      islet.regions.length > 1
        ? m.encounter_in_region({ region: region.name })
        : m.encounter_neighbors(),
    anchor: region.encounterAnchor,
    value: region.neighbors.length ? <NeighborAvatars neighbors={region.neighbors} /> : null,
  }));
  const sections: DetailSection[] = [];
  for (const [id, title, items] of [
    ["specialties", m.islet_specialties(), islet.specialties],
    ["creatures", m.islet_creatures(), islet.creatures],
  ] as const) {
    if (items?.length)
      sections.push({
        id,
        title,
        relations: items.map((item) => ({
          key: item.id,
          name: item.name,
          group: item.group,
          note: m.islet_count({ count: item.explorationCount }),
          aliases: item.aliases,
          rarity: item.rarity,
          media: cardFaceMedia(item.image, item.card?.face),
          destination: relatedItemLocation(item),
        })),
      });
  }
  return (
    <DetailPage
      imageAspect={imageAspect}
      image={
        <ResourceImage
          image={islet.image}
          alt={islet.name}
          variant="cover"
          eager
          className={imageAspect}
        />
      }
      title={islet.name}
      titleLeading={
        islet.icon && (
          <ResourceImage
            image={islet.icon}
            alt=""
            variant="thumbnail"
            className="size-9 shrink-0"
          />
        )
      }
      titleMetadata={
        <DetailTitleMetadata category={isletCategory(islet)}>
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
              kind: "text",
              label: m.search_islet(),
              value: islet.explorationRegions.length
                ? m.islet_exploration()
                : m.islet_encounter_only(),
            },
            {
              kind: "tags",
              label: m.islet_region(),
              value: islet.regions.map(({ id, name }) => ({
                key: id,
                name,
                destination: { to: "/starsea", search: { region: id } },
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
              width: "wide",
              value: islet.levelWeights.length ? (
                <ul className="flex flex-wrap gap-x-4 gap-y-1 tabular-nums">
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
        { title: m.related_entries(), fields: neighborFields },
      ]}
      sections={sections}
    />
  );
}
