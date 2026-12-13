import { m } from "@/paraglide/messages.js";
import { DetailPage, type DetailSection } from "@/features/wiki-pages/detail-page/detail-page";
import {
  DetailTitleMetadata,
  type DetailField,
} from "@/features/wiki-pages/detail-page/detail-fields";
import { GameplayRelationItem } from "@/features/entry-relations/gameplay-relation-item";
import { relatedItemLocation } from "@/features/omnidex/entry-location";
import { ResourceImage } from "@/features/resources/resource-image";
import { cardFaceMedia } from "@/features/resources/card-face-image";
import { isletDetailImageAspect, type IsletDetail } from "@/features/starsea/view";
import { NeighborAvatars } from "@/features/neighbors/avatar-link";

export function IsletDetailPage({ islet }: { islet: IsletDetail }) {
  const imageAspect = isletDetailImageAspect(islet.illustrated);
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
        count: items.length,
        previewGrid: {
          rows: 4,
          items: items.map((item) => (
            <li key={item.id} className="min-w-0">
              <GameplayRelationItem
                name={item.name}
                media={cardFaceMedia(item.image, item.card?.face)}
                destination={relatedItemLocation(item)}
              />
            </li>
          )),
        },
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
      titleMetadata={
        <DetailTitleMetadata category={m.search_islet()}>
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
                destination: { to: "/starsea", search: { region: id } },
              })),
            },
          ],
        },
        { title: m.related_entries(), fields: neighborFields },
      ]}
      sections={sections}
    />
  );
}
