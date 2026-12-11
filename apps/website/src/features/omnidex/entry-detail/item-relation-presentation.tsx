import { m } from "@/paraglide/messages.js";
import type { DetailField, DetailFieldGroup } from "@/features/wiki-pages/detail-page/field-model";
import type { projectOutfitNeighbor } from "../neighbor-outfit/detail";
import { NeighborAvatars } from "@/features/neighbors/avatar-link";
import type { projectItemRelations } from "./item-relations";

type ItemRelations = ReturnType<typeof projectItemRelations>;

export function outfitOwnerFields(
  owner: ReturnType<typeof projectOutfitNeighbor> | undefined,
): DetailField[] {
  if (owner === undefined) return [];
  const label = "所属友邻";
  return owner
    ? [{ kind: "content", label, value: <NeighborAvatars neighbors={[owner]} /> }]
    : [{ kind: "hint", label, value: "友邻资料暂未收录" }];
}

export function giftPreferenceGroup(gifts?: ItemRelations["gifts"]): DetailFieldGroup | undefined {
  if (!gifts?.length) return;
  const ids = gifts.flatMap(({ neighbors }) => neighbors.map(({ id }) => id));
  return {
    anchor: "gift-preferences",
    title: m.neighbor_preferences(),
    titleHint:
      new Set(ids).size < ids.length
        ? "同一位友邻可能出现在多栏。比如，一件家具既有木头又有玻璃，友邻可能对木头有好感、对玻璃反感。头像旁会标出各自的原因。"
        : undefined,
    fields: gifts.map(({ level, name, neighbors }) => ({
      kind: "content",
      label: name,
      anchor: `gift-${level}`,
      fullWidth: neighbors.length > 2,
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

export function isletRelationFields(islets: ItemRelations["islets"] = []) {
  const sourceFields: DetailField[] = [];
  const encounterFields: DetailField[] = [];
  for (const [role, label, hash, fields] of [
    ["creature", "出没星屿", "creatures", encounterFields],
    ["specialty", "特产来源", "specialties", sourceFields],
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
  return { sourceFields, encounterFields };
}

export function relatedVignetteFields(vignettes?: ItemRelations["vignettes"]): DetailField[] {
  if (!vignettes) return [];
  return [
    {
      kind: "entries",
      label: m.related_vignettes(),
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
