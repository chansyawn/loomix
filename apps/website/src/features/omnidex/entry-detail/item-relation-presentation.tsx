import { m } from "@/paraglide/messages.js";
import type { DetailField, DetailFieldGroup } from "@/features/wiki-pages/detail-page/field-model";
import type { projectOutfitNeighbor } from "@/features/clothing/neighbor-outfit/detail";
import { NeighborAvatars } from "@/features/neighbors/avatar-link";
import type { projectItemRelations } from "./item-relations";

type ItemRelations = ReturnType<typeof projectItemRelations>;

export function outfitOwnerFields(
  owner: ReturnType<typeof projectOutfitNeighbor> | undefined,
): DetailField[] {
  if (owner === undefined) return [];
  const label = m.belongs_neighbor();
  return owner
    ? [{ kind: "content", label, value: <NeighborAvatars neighbors={[owner]} /> }]
    : [{ kind: "hint", label, value: m.neighbor_unlisted() }];
}

export function giftPreferenceGroup(gifts?: ItemRelations["gifts"]): DetailFieldGroup | undefined {
  if (!gifts?.length) return;
  const ids = gifts.flatMap(({ neighbors }) => neighbors.map(({ id }) => id));
  return {
    anchor: "gift-preferences",
    title: m.neighbor_preferences(),
    titleHint: new Set(ids).size < ids.length ? m.gift_preference_hint() : undefined,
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
            caption: [...(specified ? [m.specific_item()] : []), ...tags].join(m.list_separator()),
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
    ["creature", m.islet_habitat(), "creatures", encounterFields],
    ["specialty", m.specialty_source(), "specialties", sourceFields],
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
          .map(({ name, encounter }) => (encounter ? m.encounter_candidate({ name }) : name))
          .join(m.list_separator()),
        destination: { to: "/islets/$id", params: { id: String(id) }, hash },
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
