import type {
  CatalogDetailDocument,
  CatalogRelations,
} from "@loomix/schema/website-views/documents";
import type { DetailField, DetailFieldGroup } from "@/features/wiki-pages/detail-page/field-model";
import { NeighborAvatars } from "@/features/neighbors/avatar-link";

export function outfitOwnerFields(owner: CatalogDetailDocument["owner"]): DetailField[] {
  if (owner === undefined) return [];
  const label = "所属友邻";
  return owner
    ? [{ kind: "content", label, value: <NeighborAvatars neighbors={[owner]} /> }]
    : [{ kind: "hint", label, value: "友邻资料暂未收录" }];
}

export function giftPreferenceGroup(
  gifts: CatalogRelations["gifts"] = [],
): DetailFieldGroup | undefined {
  const heading = { anchor: "gift-preferences", title: "友邻喜好" };
  if (!gifts.length) return;
  const ids = gifts.flatMap(({ neighbors }) => neighbors.map(({ id }) => id));
  return {
    ...heading,
    titleHint:
      new Set(ids).size < ids.length
        ? "同一位友邻可能出现在多栏。比如，一件家具既有木头又有玻璃，友邻可能对木头有好感、对玻璃反感。头像旁会标出各自的原因。"
        : undefined,
    fields: gifts.map(({ level, name, neighbors }) => ({
      kind: "content",
      label: name,
      anchor: `gift-${level}`,
      fullWidth: true,
      value: neighbors.length ? (
        <NeighborAvatars
          hash={`preference-${level}`}
          neighbors={neighbors.map(({ specified, tags, ...neighbor }) => ({
            ...neighbor,
            caption: [...(specified ? ["指定物品"] : []), ...tags].join("、"),
          }))}
        />
      ) : null,
    })),
  };
}

export function isletRelationFields(islets: CatalogRelations["islets"] = []) {
  const basicFields: DetailField[] = [];
  const encounterFields: DetailField[] = [];
  for (const [role, label, hash, fields] of [
    ["creature", "出没星屿", "creatures", encounterFields],
    ["specialty", "特产来源", "specialties", basicFields],
  ] as const) {
    const matches = islets.filter((islet) => islet[role]);
    if (!matches.length) continue;
    fields.push({
      kind: "inlineEntries",
      label,
      fullWidth: matches.length > 1,
      value: matches.map(({ id, name, image, regions }) => ({
        key: id,
        name,
        image,
        note: regions
          .map(({ name, encounter }) => (encounter ? `${name} · 邂逅候选` : name))
          .join("、"),
        destination: { to: "/starsea/islets/$id", params: { id: String(id) }, hash },
      })),
    });
  }
  return { basicFields, encounterFields };
}

export function relatedVignetteFields(
  vignettes: CatalogRelations["vignettes"] | undefined,
): DetailField[] {
  const label = "关联小栖地";
  if (!vignettes) return [];
  return [
    {
      kind: "entries",
      label,
      value: vignettes.related.map((template) => ({
        key: template.id,
        name: template.name,
        image: template.image,
        destination: {
          to: "/vignettes/$id",
          params: { id: String(template.id) },
          hash: "related-creatures",
        },
      })),
    },
  ];
}
