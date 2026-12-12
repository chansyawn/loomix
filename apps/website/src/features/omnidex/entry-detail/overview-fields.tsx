import { m } from "@/paraglide/messages.js";
import {
  DetailTitleMetadata,
  type DetailField,
  type DetailFieldGroup,
} from "@/features/wiki-pages/detail-page/detail-fields";
import { ingredientFiltersForTag } from "@/features/dishes/ingredients/search";
import { categoryNames } from "../data/omnidex";
import type { OmnidexDetailDocument } from "./entry-request";
import { collectionLabels } from "../collection-labels";
import { omnidexRelationEntry } from "../detail-relations";
import type { EntryOverview } from "./entry-overview";
import { omnidexTagField } from "./overview-tags";
import type { OmnidexDetailPresentation } from "./omnidex-detail-presentation";
import { rarityNames } from "@/features/omnidex/rarity";

export function OmnidexTitleMetadata({
  row,
  classification,
}: {
  row: OmnidexDetailDocument["entry"];
  classification?: string | null;
}) {
  const category = row.memberKind
    ? collectionLabels[row.memberKind].name
    : categoryNames[row.category];
  return (
    <DetailTitleMetadata
      id={row.id}
      category={
        classification && classification !== category ? `${category} / ${classification}` : category
      }
    >
      {row.rarity === null ? (
        m.missing_rarity()
      ) : (
        <>
          <span className="sr-only">{m.rarity()}</span>
          {rarityNames[row.rarity]()}
        </>
      )}
    </DetailTitleMetadata>
  );
}

export function overviewFieldGroups(
  overview: EntryOverview,
  presentation: OmnidexDetailPresentation,
  {
    basicFields = [],
    acquisitionFields = [],
    sourceFields = [],
    priceFields = [],
    relatedFields = [],
    encounterFields = [],
    fertilizerFields = [],
    giftPreferences,
  }: {
    basicFields?: readonly DetailField[];
    acquisitionFields?: readonly DetailField[];
    sourceFields?: readonly DetailField[];
    priceFields?: readonly DetailField[];
    relatedFields?: readonly DetailField[];
    encounterFields?: readonly DetailField[];
    fertilizerFields?: readonly DetailField[];
    giftPreferences?: DetailFieldGroup;
  } = {},
): DetailFieldGroup[] {
  const tags: DetailField[] = [];
  if (overview.ingredientTags.length)
    tags.push({
      kind: "tags",
      label: m.ingredient_tags(),
      anchor: "item-ingredient-tags",
      value: overview.ingredientTags.map((tag) => ({
        key: tag.id,
        name: tag.name,
        destination: {
          to: "/dishes",
          search: { view: "ingredients", ingredients: ingredientFiltersForTag(tag) },
        },
      })),
    });
  if (overview.filterTags.length) tags.push(omnidexTagField(m.filter_tags(), overview.filterTags));
  const fields = [...(presentation.classificationFields ?? [])];
  const attributes: DetailField[] = [];
  for (const group of overview.tagGroups) {
    const target = group.classification ? fields : attributes;
    target.push(omnidexTagField(group.label, group.tags));
  }
  const first = overview.memberships[0];
  if (first) {
    const labels = collectionLabels[first.kind];
    const { group, anchor } = labels;
    const groups = "groups" in labels ? labels.groups : group;
    fields.push({
      kind: "entries",
      label: m.belongs_to_group({ group }),
      anchor,
      moreLabel: m.group_others({ group: groups }),
      value: overview.memberships.map((group) => ({
        ...omnidexRelationEntry(group),
        image: group.image ?? undefined,
      })),
      note: overview.hasUnconfirmedMembership ? m.other_memberships({ group: groups }) : undefined,
      fullWidth: overview.memberships.length > 1 || overview.hasUnconfirmedMembership,
    });
  }
  fields.push(...basicFields, ...(presentation.fields ?? []), ...attributes);
  const conditions = presentation.encounterConditions;
  const groups: DetailFieldGroup[] = [
    { title: m.basic_info(), fields },
    {
      title: conditions?.title ?? m.acquisition_requirements(),
      fields: [
        ...acquisitionFields,
        ...(presentation.sourceFields ?? []),
        ...encounterFields,
        ...sourceFields,
        ...(conditions?.fields ?? []),
        ...priceFields,
      ],
    },
    presentation.consumptionEffects ?? {
      title: m.production_and_effects(),
      fields: presentation.resultFields ?? [],
    },
    { title: m.nav_fertilizer(), fields: fertilizerFields },
    {
      title: m.related_entries(),
      fields: [...(presentation.relatedFields ?? []), ...relatedFields],
    },
    ...(giftPreferences ? [giftPreferences] : []),
    { title: m.browse_tags(), maxColumns: 2, fields: tags },
  ];
  return groups.filter((group) => group.fields.length);
}
