import { m } from "@/paraglide/messages.js";
import { createImageResolver, type ImageIndex } from "@loomix/schema/assets";
import type { Catalog, ListedItem } from "@loomix/schema/catalog";
import { createGameplayTagIndex, type GameplayTags } from "@loomix/schema/gameplay-tags";
import type { Neighbors } from "@loomix/schema/neighbors";
import type { Vignette, Vignettes } from "@loomix/schema/vignettes";
import { hasCatalogItemDetail } from "@/features/omnidex/data/omnidex";
import { indexListedItems, itemAliases } from "@/features/omnidex/data/listed-items";
import { createCardProjector, type CardReference } from "@/features/omnidex/cards/data";
import { neighborAvatar } from "@/features/neighbors/portrait";
import {
  createRequirementMatcher,
  requirementTagLabel,
  resolveRequirementSize,
  type RequirementSize,
  type RequirementTarget,
} from "./requirement-matching";

export const siteLabels: Record<Vignette["site"], string> = {
  get land() {
    return m.site_land();
  },
  get "water-edge"() {
    return m.site_water();
  },
  get beach() {
    return m.site_beach();
  },
} as const;

type ImageResolver = ReturnType<typeof createImageResolver>;
type DisplayItem = {
  aliases?: string[];
  id: number;
  name: string;
  image: string | null;
  rarity: number | null;
  browsable: boolean;
  card?: CardReference;
};
type Condition =
  | { kind: "item"; item: DisplayItem | null }
  | { kind: "tags"; name: string; matches: DisplayItem[] };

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
    adjacent: m.place_adjacent(),
    "near-water": m.place_near_water(),
  };
  const unassignedItemRules = template.placementRules.flatMap((rule) => {
    const targets = rule.kind === "adjacent" ? rule.targets : [rule.target];
    const names = targets.map(targetName);
    const rows = targets.flatMap((target) => rowByTarget.get(targetKey(target)) ?? []);
    const label = rule.text ?? labels[rule.kind];
    if (rows.length !== targets.length) {
      return [{ id: rule.ruleId, label, targets: [...new Set(names)] }];
    }

    if (rule.kind === "near-water") {
      rowInstructions[rows[0]!]!.add(labels[rule.kind]);
    } else if (rows.length === 2 && rows[0] !== rows[1]) {
      rowInstructions[rows[0]!]!.add(m.place_next_to({ name: names[1] }));
      rowInstructions[rows[1]!]!.add(m.place_next_to({ name: names[0] }));
    } else {
      const instruction =
        rule.text ?? m.place_together({ names: [...new Set(names)].join(m.list_separator()) });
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
    name,
    image: requiredEntry(image(illustration), `illustration ${id}`),
    size: m.grid_size({ width: footprint.width, height: footprint.height }) as string,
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
    .map(({ id, name, illustration }) => ({ id, name, image: image(illustration) }));
}

export function neighborVignettes(
  { templates }: Vignettes,
  neighborId: number,
  image: ImageResolver,
) {
  return templates
    .filter((template) => template.neighborId === neighborId)
    .map(({ id, name, illustration }) => ({ id, name, image: image(illustration) }));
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
  const fallback = new Map(vignettes.fallbackItems.map((entry) => [entry.id, entry.name]));
  const neighborById = new Map(neighbors.neighbors.map((entry) => [entry.id, entry]));
  const creature = template.creatureItemId === null ? null : items.get(template.creatureItemId);
  const tagIndex = createGameplayTagIndex(gameplayTags.tags);
  const matchesRequirement = createRequirementMatcher(tagIndex);
  const tagMatches = new Map<string, DisplayItem[]>();
  const listedItems = [...items.values()].sort((left, right) => left.id - right.id);

  function describeItem(item: ListedItem): DisplayItem {
    const card = projectCard(item);
    return {
      id: item.id,
      name: item.name,
      image: image(item.image),
      rarity: item.rarity,
      browsable: hasCatalogItemDetail(item),
      card,
      ...itemAliases(item, card && items.get(card.targetId)),
    };
  }

  function describeItemId(itemId: number): DisplayItem | null {
    const item = items.get(itemId);
    if (item) return describeItem(item);
    const name = fallback.get(itemId);
    return name === undefined
      ? null
      : { id: itemId, name, image: null, rarity: null, browsable: false };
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
        name: describeTargetName(target),
        matches: matchingItems(target.allTagIds, size),
      };
    }
    return { kind: "item", item: describeItemId(target.itemId) };
  }

  function describeTargetName(target: RequirementTarget) {
    return "itemId" in target
      ? (describeItemId(target.itemId)?.name ?? m.unknown_item())
      : requirementTagLabel(target.allTagIds, tagIndex);
  }

  const { rowInstructions, unassignedItemRules } = describePlacement(template, describeTargetName);

  return {
    ...summarize(template, image),
    requiresAdjacency: template.placementRules.some((rule) => rule.kind === "adjacent"),
    requirements: template.requirements.map(
      ({ target, support, area, quantity, examples }, index) => {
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
          target: condition,
          support: support ? describeTargetName(support) : null,
          sizeLabel: size?.label ?? null,
          quantity,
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
