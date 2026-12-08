import { createImageResolver, type ImageIndex } from "@loomix/schema/assets";
import type { Catalog, ListedItem } from "@loomix/schema/catalog";
import { createGameplayTagIndex, tagLabel, type GameplayTags } from "@loomix/schema/gameplay-tags";
import type { Neighbors } from "@loomix/schema/neighbors";
import type { Vignette, Vignettes } from "@loomix/schema/vignettes";
import { hasCatalogItemDetail } from "../omnidex/data/catalog";
import { indexListedItems } from "../omnidex/data/listed-items";
import { createCardProjector, type CardReference } from "../omnidex/cards/data";
import { neighborAvatar } from "../neighbors/portrait";
import {
  createRequirementMatcher,
  resolveRequirementSize,
  type RequirementSize,
  type RequirementTarget,
} from "./requirement-matching";

export const siteLabels = { land: "陆地", "water-edge": "水边", beach: "沙滩" } as const;

type ImageResolver = ReturnType<typeof createImageResolver>;
type DisplayItem = {
  id: number;
  name: string;
  image: string | null;
  browsable: boolean;
  card?: CardReference;
};
type Condition =
  | { kind: "item"; item: DisplayItem | null }
  | { kind: "tags"; labels: string[]; matches: DisplayItem[] };

function targetKey(target: RequirementTarget) {
  return "itemId" in target
    ? `item:${target.itemId}`
    : `tags:${[...new Set(target.allTagIds)].sort((left, right) => left - right).join(",")}`;
}

function describePlacement(template: Vignette, targetName: (target: RequirementTarget) => string) {
  const rowByTarget = new Map<string, number | null>();
  const rowInstructions = template.requirements.map(({ target }, index) => {
    const key = targetKey(target);
    rowByTarget.set(key, rowByTarget.has(key) ? null : index);
    return new Set<string>();
  });
  const labels = {
    adjacent: "相邻摆放",
    "near-water": "靠近水域",
  };
  const unassignedItemRules = template.placementRules.flatMap((rule) => {
    const targets = rule.kind === "adjacent" ? rule.targets : [rule.target];
    const names = targets.map(targetName);
    const rows = targets.flatMap((target) => rowByTarget.get(targetKey(target)) ?? []);
    const label = rule.text?.zh ?? labels[rule.kind];
    if (rows.length !== targets.length) {
      return [{ id: rule.ruleId, label, targets: [...new Set(names)] }];
    }

    if (rule.kind === "near-water") {
      rowInstructions[rows[0]!]!.add(labels[rule.kind]);
    } else if (rows.length === 2 && rows[0] !== rows[1]) {
      rowInstructions[rows[0]!]!.add(`与${names[1]}相邻摆放`);
      rowInstructions[rows[1]!]!.add(`与${names[0]}相邻摆放`);
    } else {
      const instruction = rule.text?.zh ?? `所有${[...new Set(names)].join("、")}相邻摆放`;
      for (const row of rows) rowInstructions[row]!.add(instruction);
    }
    return [];
  });
  return { rowInstructions, unassignedItemRules };
}

function requiredEntry<Entry>(entry: Entry | undefined | null, description: string): Entry {
  if (entry == null) throw new Error(`Missing vignette ${description}`);
  return entry;
}

function summarize(
  { id, name, illustration, footprint, stars, site }: Vignette,
  image: ImageResolver,
) {
  return {
    id,
    name: name.zh,
    image: requiredEntry(image(illustration), `illustration ${id}`),
    size: `${footprint.width} × ${footprint.height} 格`,
    stars,
    site,
    terrain: siteLabels[site],
  };
}

export function toVignetteList({ templates }: Vignettes, imageIndex: ImageIndex) {
  const image = createImageResolver(imageIndex);
  return [...templates]
    .sort((left, right) => left.id - right.id)
    .map((entry) => summarize(entry, image));
}

export type VignetteSummary = ReturnType<typeof summarize>;

export function creatureVignettes(
  { templates }: Vignettes,
  creatureId: number,
  image: ImageResolver,
) {
  return templates
    .filter(({ creatureItemId }) => creatureItemId === creatureId)
    .map(({ id, name, illustration }) => ({ id, name: name.zh, image: image(illustration) }));
}

export function neighborVignettes(
  { templates }: Vignettes,
  neighborId: number,
  image: ImageResolver,
) {
  return templates
    .filter((template) => template.neighborId === neighborId)
    .map(({ id, name, illustration }) => ({ id, name: name.zh, image: image(illustration) }));
}

export function toVignetteDetail(
  id: number,
  {
    vignettes,
    imageIndex,
    catalog,
    gameplayTags,
    neighbors,
  }: {
    vignettes: Vignettes;
    imageIndex: ImageIndex;
    catalog: Catalog;
    gameplayTags: GameplayTags;
    neighbors: Neighbors;
  },
) {
  const template = vignettes.templates.find((entry) => entry.id === id);
  if (!template) return null;

  const image = createImageResolver(imageIndex);
  const items = indexListedItems(catalog.items);
  const projectCard = createCardProjector(items, imageIndex);
  const fallback = new Map(vignettes.fallbackItems.map((entry) => [entry.id, entry.name.zh]));
  const neighborById = new Map(neighbors.neighbors.map((entry) => [entry.id, entry]));
  const creature = template.creatureItemId === null ? null : items.get(template.creatureItemId);
  const tagIndex = createGameplayTagIndex(gameplayTags.tags);
  const matchesRequirement = createRequirementMatcher(tagIndex);
  const tagMatches = new Map<string, DisplayItem[]>();
  const listedItems = [...items.values()].sort((left, right) => left.id - right.id);

  function describeItem(item: ListedItem): DisplayItem {
    return {
      id: item.id,
      name: item.name,
      image: image(item.image),
      browsable: hasCatalogItemDetail(item),
      card: projectCard(item),
    };
  }

  function describeItemId(itemId: number): DisplayItem | null {
    const item = items.get(itemId);
    if (item) return describeItem(item);
    const name = fallback.get(itemId);
    return name === undefined ? null : { id: itemId, name, image: null, browsable: false };
  }

  function matchingItems(tagIds: number[], size?: RequirementSize) {
    const key = `${size ? (size.tagId ?? "missing") : "any"}:${[...tagIds].sort((left, right) => left - right).join(",")}`;
    const existing = tagMatches.get(key);
    if (existing) return existing;
    const matches = listedItems
      .filter((item) => matchesRequirement(item, { allTagIds: tagIds }, size))
      .map(describeItem);
    tagMatches.set(key, matches);
    return matches;
  }

  function describeCondition(target: RequirementTarget, size?: RequirementSize): Condition {
    if ("allTagIds" in target) {
      return {
        kind: "tags",
        labels: target.allTagIds.map((tagId) => tagLabel(tagIndex.get(tagId))),
        matches: matchingItems(target.allTagIds, size),
      };
    }
    return { kind: "item", item: describeItemId(target.itemId) };
  }

  function describeTargetName(target: RequirementTarget) {
    return "itemId" in target
      ? (describeItemId(target.itemId)?.name ?? "未收录物品")
      : target.allTagIds.map((tagId) => tagLabel(tagIndex.get(tagId))).join(" 且 ");
  }

  const { rowInstructions, unassignedItemRules } = describePlacement(template, describeTargetName);

  return {
    ...summarize(template, image),
    taskPlacementHints: template.taskPlacementHints.map((text) => text.zh),
    requirements: template.requirements.map(
      ({ label, target, support, area, quantity, examples }, index) => {
        const size = resolveRequirementSize(area, tagIndex);
        const shownExamples = examples.flatMap(({ itemId, quantity }) => {
          const item = describeItemId(itemId);
          return item ? [{ item, quantity }] : [];
        });
        const condition = describeCondition(target, size);
        const item = condition.kind === "item" ? condition.item : null;
        if (item && !shownExamples.some((example) => example.item.id === item.id)) {
          shownExamples.unshift({ item, quantity: quantity.displayed });
        }
        return {
          label: label.zh,
          target: condition,
          support: support ? describeTargetName(support) : null,
          sizeLabel: size?.label ?? null,
          quantity: quantity.displayed,
          instructions: [...rowInstructions[index]!],
          examples: shownExamples,
        };
      },
    ),
    unassignedItemRules,
    creature:
      template.creatureItemId === null
        ? null
        : describeItem(
            requiredEntry(
              creature?.kind === "creature" ? creature : undefined,
              `creature ${template.creatureItemId}`,
            ),
          ),
    neighbor:
      template.neighborId === null
        ? null
        : neighborAvatar(
            requiredEntry(neighborById.get(template.neighborId), `neighbor ${template.neighborId}`),
            image,
          ),
  };
}

export type VignetteDetail = NonNullable<ReturnType<typeof toVignetteDetail>>;
