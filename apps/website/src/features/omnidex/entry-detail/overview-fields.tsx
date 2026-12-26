import { m } from "@/paraglide/messages.js";
import { Link } from "@tanstack/react-router";
import { itemKindLabels } from "../browse/kinds";
import { omnidexSearchForTag } from "../browse/search";
import {
  DetailTitleMetadata,
  type DetailField,
  type DetailFieldGroup,
} from "@/features/wiki-pages/detail-page/detail-fields";
import { ingredientFiltersForTag } from "@/features/dishes/ingredients/search";
import { categoryNames } from "../data/omnidex";
import type { OmnidexDetailDocument } from "./document";
import { collectionLabels } from "../collection-labels";
import { omnidexRelationEntry } from "./relation-fields";
import type { GuideTarget } from "@/features/handbook/guide-pages";
import type { EntryOverview } from "./entry-overview";
import { omnidexTagField } from "./overview-tags";
import type { OmnidexDetailPresentation } from "./presentation";
import { rarityNames } from "../display/rarity";

export function OmnidexTitleMetadata({
  row,
  classification,
  overview,
}: {
  row: OmnidexDetailDocument["entry"];
  classification?: string | null;
  overview: EntryOverview;
}) {
  const category = row.memberKind
    ? collectionLabels[row.memberKind].name
    : (classification ??
      (row.category === "miscellaneous"
        ? itemKindLabels[row.utilityItem ? "utilityItem" : "material"]()
        : categoryNames[row.category]));
  const types =
    overview.tagGroups.find((group) => group.classification)?.tags ??
    overview.detailTags.furnitureType;
  const subtype = types.length === 1 ? types[0] : undefined;
  const typeLabel =
    subtype?.filterable && subtype.id !== null ? (
      <Link to="/omnidex" search={omnidexSearchForTag(subtype.id)} className="inline-link">
        {subtype.name}
      </Link>
    ) : (
      subtype?.name
    );
  return (
    <DetailTitleMetadata
      category={
        !subtype ? (
          category
        ) : subtype.name === category ? (
          typeLabel
        ) : (
          <>
            {category} · {typeLabel}
          </>
        )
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
    basicGuides,
    completion,
    acquisitionFields = [],
    sourceFields = [],
    priceFields = [],
    relatedFields = [],
    encounterFields = [],
    fertilizerFields = [],
    giftPreferences,
  }: {
    basicFields?: readonly DetailField[];
    basicGuides?: readonly GuideTarget[];
    completion?: DetailField;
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
      wide: true,
      anchor: "item-ingredient-tags",
      value: overview.ingredientTags.map((tag) => ({
        key: tag.id,
        name: tag.name,
        destination: {
          to: "/dishes",
          search: { view: "ingredients", ...ingredientFiltersForTag(tag) },
        },
      })),
    });
  const shown = new Set(
    [
      ...overview.tagGroups.flatMap((group) => group.tags),
      ...Object.values(overview.detailTags).flat(),
    ].map((tag) => tag.id),
  );
  // 「虚拟道具」只用于列表筛选，详情保留货币、限时道具等更具体的用途。
  const remaining = overview.filterTags.filter((tag) => tag.id !== 45 && !shown.has(tag.id));
  if (remaining.length) tags.push({ ...omnidexTagField(m.filter_tags(), remaining), wide: true });
  const fields = [...basicFields, ...(presentation.fields ?? [])];
  if (completion) fields.push(completion);
  for (const group of overview.tagGroups) {
    if (group.classification && group.tags.length === 1) continue;
    fields.push(omnidexTagField(group.label, group.tags));
  }
  fields.push(...(presentation.resultFields ?? []));
  const first = overview.memberships[0];
  if (first) {
    const labels = collectionLabels[first.kind];
    const { group, anchor } = labels;
    const groups = "groups" in labels ? labels.groups : group;
    fields.push({
      kind: overview.memberships.length > 1 ? "inlineEntries" : "entries",
      label: first.playerSet ? m.player_set() : m.belongs_to_group({ group }),
      anchor,
      value: overview.memberships.map((group) => ({
        ...omnidexRelationEntry(group),
        image: group.image ?? undefined,
        thumbnailSize: group.kind === "furniture" ? ("wide" as const) : undefined,
      })),
      note: overview.hasUnconfirmedMembership ? m.other_memberships({ group: groups }) : undefined,
    });
  }
  const groups: DetailFieldGroup[] = [
    { title: m.basic_info(), fields, guides: basicGuides },
    {
      title: m.acquisition_requirements(),
      guides: presentation.sourceGuides,
      fields: [
        ...acquisitionFields,
        ...(presentation.sourceFields ?? []),
        ...encounterFields,
        ...sourceFields,
        ...priceFields,
        ...fertilizerFields,
      ],
    },
    {
      title: m.related_entries(),
      anchor: giftPreferences?.anchor,
      fields: [
        ...(presentation.relatedFields ?? []),
        ...relatedFields,
        ...(giftPreferences?.fields ?? []),
        ...tags,
      ],
    },
  ];
  return groups.filter((group) => group.fields.length);
}
