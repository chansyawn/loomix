import type { RecordType } from "../../schema.ts";
import type { ClientGameplayTagIndex as GameplayTagIndex } from "../gameplay-tags/client.ts";
import type { Row, TableRow } from "../../types.ts";
import type { Tables } from "../decode/tables.ts";
import type { CreatureDisplayMap } from "../decode/bindata.ts";
import { profile } from "../../../profile.ts";
import { splitTags } from "./model.ts";

export interface Subgroup {
  group: number;
  id: number;
  name: string | null;
  filters: string[];
}

export function localizedLabels(
  keys: string[],
  translate: (key: string) => string | null,
): string[] | null {
  const labels = keys.map(translate);
  return labels.length &&
    labels.every((label): label is string => label !== null && label.length > 0)
    ? labels
    : null;
}

export interface Vocabulary {
  tagIndex: GameplayTagIndex;
  qualityLabels: Map<number, string | null>;
  subgroups: Subgroup[];
  groupNames: Record<number, RecordType>;
  setTags: Record<string, RecordType>;
  furnitureTypes: TableRow[];
  cookware: TableRow[];
  scales: Map<number | null, TableRow>;
  difficulties: Map<number | null, TableRow>;
  cropsByProduct: Map<number, TableRow>;
  tags(row: Row, field: number): string[];
  translateTag: (name: string) => string | null;
  renderTags(values: string[]): string | null;
  renderDisplay: (value: string | null) => string | null;
}

const GROUP_NAMES: Record<number, RecordType> = {
  1: "creatures.item",
  2: "plants.item",
  3: "dishes.item",
  4: "furniture.item",
  5: "clothing.item",
  6: "miscellaneous.item",
};

const SET_TAGS: Record<string, RecordType> = {
  家具套组: "furniture.set",
  服装套组: "clothing.set",
  鱼套组: "creatures.series",
  昆虫套组: "creatures.series",
  赶海生物套组: "creatures.series",
  作物套组: "plants.series",
  花套组: "plants.series",
  烹饪套组: "dishes.series",
};

export function createVocabulary(
  tables: Tables,
  tagIndex: GameplayTagIndex,
  display: CreatureDisplayMap,
): Vocabulary {
  const translateTag = (name: string): string | null =>
    tagIndex.findByName(name)?.displayName ?? null;
  const tags = (row: Row, field: number) => splitTags(tables.string(row, field));
  const renderTags = (values: string[]): string | null => {
    const translated = values.map(translateTag);
    return values.length && translated.every(Boolean) ? [...new Set(translated)].join("，") : null;
  };
  const renderDisplay = (value: string | null): string | null => {
    const keys = splitTags(value);
    const values = keys.map((key) => {
      const direct = tables.key(display[key]?.textContent?.textId ?? key);
      if (direct !== null) return direct;
      const habitat = tagIndex.findByName("栖息地");
      const enumName = key.replace(/^CHabitat_/, "");
      const candidates = tagIndex.tags.filter((tag) => tag.enumName === enumName);
      const matches = key.startsWith("CHabitat_")
        ? habitat
          ? tagIndex.select(
              candidates.map((tag) => tag.id),
              habitat.id,
            )
          : []
        : candidates;
      if (matches.length > 1) throw new Error(`Ambiguous ecological GameplayTag ${key}`);
      const node = matches[0];
      return (
        node?.displayName ??
        (key.startsWith("CHabitat_") && node ? tables.key(`TagDisplayName_${node.enumName}`) : null)
      );
    });
    return keys.length && values.every(Boolean) ? [...new Set(values)].join("，") : null;
  };

  const qualityRows = tables.rows(profile.roots.qualities);
  const qualityLabels = new Map(
    qualityRows.map((row) => [tables.uint(row, 1, 0), tables.text(row, 2)]),
  );
  if (
    [...qualityLabels].some(([id, label]) => !Number.isInteger(id) || !label) ||
    qualityLabels.size !== 5
  )
    throw new Error("Quality enum changed");

  const subgroups = tables.rows(profile.roots.categories).map((row) => ({
    group: tables.id(row),
    id: tables.uint(row, 3, 0),
    name: tables.text(row, 4),
    filters: tags(row, 5),
  }));

  return {
    tagIndex,
    qualityLabels,
    subgroups,
    groupNames: GROUP_NAMES,
    setTags: SET_TAGS,
    furnitureTypes: tables.rows(profile.roots.furnitureTypes),
    cookware: tables.rows(profile.roots.cookware),
    scales: tables.byId(profile.roots.creatureScale),
    difficulties: tables.byId(profile.roots.recipeDifficulty),
    cropsByProduct: buildCropByProduct(tables),
    tags,
    translateTag,
    renderTags,
    renderDisplay,
  };
}

function buildCropByProduct(tables: Tables): Map<number, TableRow> {
  const result = new Map<number, TableRow>();
  for (const row of tables.rows(profile.roots.crops))
    for (const id of tables.vector(row, profile.fields.crops.products) ?? []) {
      if (result.has(id)) throw new Error(`Duplicate crop product ${id}`);
      result.set(id, row);
    }
  return result;
}
