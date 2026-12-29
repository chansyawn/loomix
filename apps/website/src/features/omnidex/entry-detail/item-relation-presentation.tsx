import { m } from "@/paraglide/messages.js";
import {
  textField,
  type DetailField,
  type DetailFieldGroup,
} from "@/features/wiki-pages/detail-page/field-model";
import type { projectOutfitNeighbor } from "@/features/clothing/neighbor-outfit/detail";
import { InlineEntryList } from "@/features/wiki-pages/detail-page/entry-list";
import { FlowerLevelHint } from "@/features/starsea/flower-levels";
import { landingLevelName } from "@/features/starsea/landing-level";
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
    : [textField(label, m.neighbor_unlisted())];
}

export function giftPreferenceGroup(gifts?: ItemRelations["gifts"]): DetailFieldGroup | undefined {
  if (!gifts?.length) return;
  const seen = new Set<number>();
  const repeated = new Set<number>();
  for (const { neighbors } of gifts)
    for (const { id } of neighbors) {
      if (seen.has(id)) repeated.add(id);
      seen.add(id);
    }
  const firstRepeated = gifts.find(({ neighbors }) => neighbors.some(({ id }) => repeated.has(id)));
  return {
    anchor: "gift-preferences",
    title: m.neighbor_preferences(),
    fields: gifts.map(({ level, name, neighbors }) => ({
      kind: "content",
      label: name,
      hint: level === firstRepeated?.level ? m.gift_preference_hint() : undefined,
      anchor: `gift-${level}`,
      wide: neighbors.length > 1 || repeated.size > 0,
      value: neighbors.length ? (
        <NeighborAvatars
          hash={`preference-${level}`}
          neighbors={neighbors.map(({ specified, tags, ...neighbor }) => ({
            ...neighbor,
            caption: repeated.has(neighbor.id)
              ? [...(specified ? [m.specific_item()] : []), ...tags].join(m.list_separator())
              : undefined,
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
    const entries = matches.map(({ id, name, image, regions, flowerLevels }) => ({
      key: id,
      thumbnailSize: "wide" as const,
      name,
      image,
      note: [
        ...regions.map(({ name, encounter }) =>
          encounter ? m.encounter_candidate({ name }) : name,
        ),
        flowerLevels?.map(landingLevelName).join(m.list_separator()),
      ]
        .filter(Boolean)
        .join(" · "),
      destination: { to: "/islets/$id" as const, params: { id: String(id) }, hash },
    }));
    if (matches.some(({ flowerLevels }) => flowerLevels)) {
      fields.push({
        kind: "content",
        wide: true,
        label,
        value: (
          <div className="grid min-w-0 gap-1 py-1">
            <FlowerLevelHint />
            <InlineEntryList entries={entries} label={label} />
          </div>
        ),
      });
    } else {
      fields.push({ kind: "inlineEntries", label, value: entries });
    }
  }
  return { sourceFields, encounterFields };
}

export function relatedVignetteFields(vignettes?: ItemRelations["vignettes"]): DetailField[] {
  if (!vignettes) return [];
  return [
    {
      kind: "entries",
      label: m.related_vignettes(),
      value: vignettes.map((template) => ({
        key: template.id,
        thumbnailSize: "wide",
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
