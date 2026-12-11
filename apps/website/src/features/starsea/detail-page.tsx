import { m } from "@/paraglide/messages.js";
import { DetailPage, type DetailSection } from "@/features/wiki-pages/detail-page/detail-page";
import {
  DetailTitleMetadata,
  type DetailField,
} from "@/features/wiki-pages/detail-page/detail-fields";
import { CatalogRelations } from "@/features/omnidex/detail-relations";
import { ResourceImage } from "@/features/resources/resource-image";
import { starseaDetailImageAspect, type StarseaDetail } from "./view";
import { NeighborAvatars } from "@/features/neighbors/avatar-link";

export function StarseaDetailPage({ islet }: { islet: StarseaDetail }) {
  const imageAspect = starseaDetailImageAspect(islet.illustrated);
  const galaxies = [...new Set(islet.regions.map(({ galaxyName }) => galaxyName))];
  const neighborFields = islet.regions.map<DetailField>((region) => ({
    kind: "content",
    label: islet.regions.length > 1 ? `候选邂逅友邻（${region.name}）` : "候选邂逅友邻",
    anchor: region.encounterAnchor,
    value: region.neighbors.length ? <NeighborAvatars neighbors={region.neighbors} /> : null,
  }));
  const sections: DetailSection[] = [];
  for (const [id, title, items] of [
    ["creatures", "星屿生物", islet.creatures],
    ["specialties", "星屿特产", islet.specialties],
  ] as const) {
    if (items?.length)
      sections.push({ id, title, content: <CatalogRelations items={items} variant="default" /> });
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
        <DetailTitleMetadata id={islet.id} category={m.search_islet()}>
          {galaxies.length
            ? galaxies.map((galaxy) => `${galaxy}星系`).join("、")
            : "所属星系未提供"}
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
