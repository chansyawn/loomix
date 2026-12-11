import { m } from "@/paraglide/messages.js";
import { localizedLabel } from "@/features/localization/display-label";
import {
  DetailTitleMetadata,
  type DetailField,
  type DetailFieldGroup,
} from "@/features/wiki-pages/detail-page/detail-fields";
import { ingredientFiltersForTag } from "../ingredients/search";
import { categoryNames, type CatalogEntryRow } from "../data/catalog";
import { collectionLabels } from "../collection-labels";
import { catalogRelationEntry } from "../detail-relations";
import type { EntryOverview } from "./entry-overview";
import { catalogTagField } from "./overview-tags";
import type { CatalogDetailPresentation } from "./catalog-detail-presentation";
import { qualityNames } from "@/features/omnidex/quality";

export function CatalogTitleMetadata({
  row,
  classification,
}: {
  row: CatalogEntryRow;
  classification?: string | null;
}) {
  const category = localizedLabel(
    "memberKind" in row.record
      ? collectionLabels[row.record.memberKind].name
      : categoryNames[row.category],
  );
  return (
    <DetailTitleMetadata
      id={row.id}
      category={
        classification && classification !== category ? `${category} / ${classification}` : category
      }
    >
      {row.quality === null ? (
        "品阶未提供"
      ) : (
        <>
          <span className="sr-only">{m.quality()}</span>
          {qualityNames[row.quality]}
        </>
      )}
    </DetailTitleMetadata>
  );
}

export function overviewFieldGroups(
  overview: EntryOverview,
  presentation: CatalogDetailPresentation,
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
  if (overview.filterTags.length) tags.push(catalogTagField("筛选标签", overview.filterTags));
  const fields = [...(presentation.classificationFields ?? [])];
  const attributes: DetailField[] = [];
  for (const group of overview.tagGroups) {
    const target = group.classification ? fields : attributes;
    target.push(catalogTagField(group.label, group.tags));
  }
  const first = overview.memberships[0];
  if (first) {
    const { group, anchor } = collectionLabels[first.kind];
    fields.push({
      kind: "entries",
      label: `所属${group}`,
      anchor,
      moreLabel: `其他${group}`,
      value: overview.memberships.map((group) => ({
        ...catalogRelationEntry(group),
        image: group.image ?? undefined,
      })),
      note: overview.hasUnconfirmedMembership ? `其他${group}的成员关系未确认` : undefined,
      fullWidth: overview.memberships.length > 1 || overview.hasUnconfirmedMembership,
    });
  }
  fields.push(...basicFields, ...(presentation.fields ?? []), ...attributes);
  const conditions = presentation.encounterConditions;
  const groups: DetailFieldGroup[] = [
    { title: m.basic_info(), fields },
    {
      title: conditions?.title ?? "获取与条件",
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
