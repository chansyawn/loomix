import { DetailPage, type DetailSection } from "@/features/detail-page/detail-page";
import { DetailTitleMetadata, type DetailField } from "@/features/detail-page/detail-fields";
import { CatalogRelations } from "@/features/omnidex/detail-relations";
import { RecordImage } from "@/features/omnidex/record-image";
import type { StarseaDetail } from "./view";

export function StarseaDetailPage({ islet }: { islet: StarseaDetail }) {
  const galaxies = [...new Set(islet.regions.map(({ galaxyName }) => galaxyName))];
  const neighborFields = islet.regions.map<DetailField>((region) => ({
    kind: "neighbors",
    label: islet.regions.length > 1 ? `关联友邻（${region.name}）` : "关联友邻",
    anchor: region.encounterAnchor,
    value: region.neighbors,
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
      imageAspect="aspect-video"
      image={
        <RecordImage
          key={islet.image}
          image={islet.image}
          name={islet.name}
          fit={islet.illustrated ? "cover" : "contain"}
          inset={islet.illustrated ? "none" : "lg"}
          eager
          className={islet.illustrated ? "aspect-video" : "aspect-2/1"}
        />
      }
      title={islet.name}
      titleMetadata={
        <DetailTitleMetadata id={islet.id} category="星屿">
          {galaxies.length
            ? galaxies.map((galaxy) => `${galaxy}星系`).join("、")
            : "所属星系未提供"}
        </DetailTitleMetadata>
      }
      fieldGroups={[
        {
          title: "基本信息",
          fields: [
            {
              kind: "tags",
              label: "所属星海区域",
              value: islet.regions.map(({ id, name }) => ({
                key: id,
                name,
                destination: { to: "/starsea", search: { region: id } },
              })),
            },
            ...neighborFields,
          ],
        },
      ]}
      sections={sections}
    />
  );
}
