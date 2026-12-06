import { DetailTitleMetadata } from "@/features/wiki-pages/detail-page/detail-fields";
import { DetailPage, type DetailSection } from "@/features/wiki-pages/detail-page/detail-page";
import { catalogRelationEntry } from "../omnidex/detail-relations";
import { textField, quantityField } from "@/features/wiki-pages/detail-page/field-model";
import { ResourceImage } from "@/features/resources/resource-image";
import { VignetteRequirements } from "./requirements";
import { VignettePlacementRules } from "./placement-reference";
import type { VignetteDetail } from "./view";
import { NeighborAvatars } from "@/features/neighbors/avatar-link";

export function VignetteDetailPage({ entry }: { entry: VignetteDetail }) {
  const sections: DetailSection[] = [
    {
      id: "vignette-requirements",
      title: "布景要求",
      content: (
        <>
          {entry.taskPlacementHints.map((hint) => (
            <p key={hint} className="mb-3 text-sm whitespace-pre-line">
              <span className="font-medium">任务指定地点 · </span>
              {hint}
            </p>
          ))}
          <VignettePlacementRules rules={entry.unassignedItemRules} />
          <VignetteRequirements requirements={entry.requirements} />
        </>
      ),
    },
  ];
  return (
    <DetailPage
      imageAspect="aspect-2/1"
      image={
        <ResourceImage
          image={entry.image}
          name={entry.name}
          variant="cover"
          eager
          className="aspect-2/1"
        />
      }
      title={entry.name}
      titleMetadata={
        <DetailTitleMetadata id={entry.id} category="小栖地">
          {entry.stars} 星
        </DetailTitleMetadata>
      }
      fieldGroups={[
        {
          title: "基本信息",
          fields: [quantityField("尺寸", entry.size), textField("地形", entry.terrain)],
        },
        {
          title: "关联条目",
          fields: [
            {
              kind: "content",
              label: "关联友邻",
              value: entry.neighbor ? <NeighborAvatars neighbors={[entry.neighbor]} /> : null,
              anchor: "related-neighbors",
            },
            {
              kind: "entries",
              label: "关联生物",
              value: entry.creature ? [catalogRelationEntry(entry.creature)] : [],
              anchor: "related-creatures",
            },
          ],
        },
      ]}
      sections={sections}
    />
  );
}
