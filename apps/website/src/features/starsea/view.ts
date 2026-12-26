import type { SeasonMarks } from "@/features/seasons/relations";
import { createImageResolver, type ImageIndex } from "@loomix/schema/assets";
import type { Catalog } from "@loomix/schema/catalog";
import type { GameplayTagIndex } from "@loomix/schema/gameplay-tags";
import type { Neighbors } from "@loomix/schema/neighbors";
import type { Starsea } from "@loomix/schema/starsea";
import type { Vignettes } from "@loomix/schema/vignettes";
import { neighborAliases, neighborAvatar } from "@/features/neighbors/portrait";
import { hasCatalogItemDetail } from "@/features/omnidex/data/omnidex";
import { indexListedItems, itemAliases } from "@/features/omnidex/data/listed-items";
import { createCardProjector } from "@/features/omnidex/cards/data";
import {
  isletResources,
  isletFlowerIds,
  regionalCreatures,
  isletCreatureSpawns,
  mineralSpawnGroups,
  mineralTagId,
  resourceTagIds,
} from "./spawns";

type Islet = Starsea["islets"][number];
type Region = Starsea["regions"][number];
type StarseaRegion = Pick<Region, "id" | "name" | "galaxyName">;

const groupTags = new Set([...resourceTagIds, 23, 31, 34, 77]);

function isletItemGroup(item: { id: number; tagIds: number[] }, tags: GameplayTagIndex) {
  const matches = new Set(
    item.tagIds
      .flatMap(tags.ancestors)
      .filter((tag) => groupTags.has(tag.id))
      .map((tag) => tag.id),
  );
  const [id] = matches;
  if (matches.size !== 1 || id === undefined) {
    throw new Error(`星屽物品 ${item.id} 应匹配一个分类，实际匹配 ${matches.size} 个`);
  }
  const label = tags.get(id).displayName;
  if (!label) throw new Error(`星屽物品分类 ${id} 缺少显示名称`);
  return { id, label };
}

function displayedIds(islet: Islet) {
  return new Set([...(islet.displayedSpecialtyIds ?? []), ...(islet.displayedCreatureIds ?? [])]);
}

type RegionMembership = {
  region: StarseaRegion;
  exploration: boolean;
  neighborIds: Set<number>;
};

function encounterAnchor(memberships: RegionMembership[], region: StarseaRegion) {
  const first = memberships.find(({ neighborIds }) => neighborIds.size);
  return first?.region.id === region.id ? "encounters" : `encounters-${region.id}`;
}

function requireEntry<Entry>(index: ReadonlyMap<number, Entry>, id: number, kind: string): Entry {
  const entry = index.get(id);
  if (!entry) throw new Error(`Unknown starsea ${kind}: ${id}`);
  return entry;
}

function indexStarsea(starsea: Starsea, image: ReturnType<typeof createImageResolver>) {
  const isletById = new Map(starsea.islets.map((islet) => [islet.id, islet]));
  const styleById = new Map(starsea.iconStyles.map((style) => [style.id, style]));
  const membershipsByIslet = new Map<number, RegionMembership[]>();

  for (const source of starsea.regions) {
    const { id, name, galaxyName } = source;
    const region = { id, name, galaxyName };
    const local = new Map<number, RegionMembership>(
      source.explorationIsletIds.map((isletId) => [
        isletId,
        { region, exploration: true, neighborIds: new Set<number>() },
      ]),
    );
    for (const { neighborId, candidateIsletIds } of source.encounters) {
      for (const isletId of candidateIsletIds ?? []) {
        const membership = local.get(isletId) ?? {
          region,
          exploration: false,
          neighborIds: new Set<number>(),
        };
        membership.neighborIds.add(neighborId);
        local.set(isletId, membership);
      }
    }
    for (const [isletId, membership] of local) {
      requireEntry(isletById, isletId, "islet");
      const memberships = membershipsByIslet.get(isletId) ?? [];
      memberships.push(membership);
      membershipsByIslet.set(isletId, memberships);
    }
  }

  function summarize(islet: Islet, memberships: RegionMembership[]) {
    const style = requireEntry(styleById, islet.iconStyleId, "icon style");
    const explorationRegions = memberships
      .filter((entry) => entry.exploration)
      .map((entry) => entry.region.id);
    const illustration = image(islet.illustration);
    return {
      id: islet.id,
      name: islet.name,
      lockedHour: islet.lockedHour,
      image: illustration ?? image(style.icon),
      illustrated: illustration !== null,
      explorationRegions,
      icon: image(style.icon),
      requiredDistinctVisits: islet.requiredDistinctVisits,
      regions: memberships.map(({ region }) => region),
    };
  }

  return { isletById, membershipsByIslet, summarize };
}

export function toStarseaList(
  starsea: Starsea,
  imageIndex: ImageIndex,
  catalog: Catalog,
  neighbors: Neighbors,
  tags: GameplayTagIndex,
  seasons?: SeasonMarks,
) {
  const items = indexListedItems(catalog.items);
  const image = createImageResolver(imageIndex);
  const neighborById = new Map(neighbors.neighbors.map((neighbor) => [neighbor.id, neighbor]));
  function listItems(ids: number[] | null) {
    return (ids ?? []).flatMap((id) => {
      const item = items.get(id);
      return item ? [{ id, name: item.name, image: image(item.image), ...itemAliases(item) }] : [];
    });
  }
  function listNeighbor(id: number) {
    const neighbor = requireEntry(neighborById, id, "neighbor");
    const { name, avatar } = neighborAvatar(neighbor, image);
    return { id, name, image: avatar, ...neighborAliases(neighbor) };
  }
  const { isletById, membershipsByIslet, summarize } = indexStarsea(starsea, image);
  return {
    regions: starsea.regions.map((source) => {
      const { id, name, stationImage, map } = source;
      const extras = regionalCreatures(source, isletById, tags);
      const region = {
        id,
        name,
        stationImage: image(stationImage),
        ...(seasons?.has(id) && { themeSeasons: seasons.get(id) }),
        regionalCreatures: listItems([...extras.keys()]).map((item) => ({
          ...item,
          ...extras.get(item.id)!,
        })),
      };
      if (!map) return { ...region, map: null };
      const background = imageIndex.images.find(
        (entry) =>
          entry.assetId === map.background.assetId && entry.variant === map.background.variant,
      );
      const stationIcon = image(map.stationIcon);
      const gateIcon = image(map.gateIcon);
      if (!background || !stationIcon || !gateIcon) throw new Error(`星海区域 ${id} 缺少地图图片`);
      return {
        ...region,
        map: {
          ...map,
          background: background.file,
          width: background.width,
          height: background.height,
          stationIcon,
          gateIcon,
        },
      };
    }),
    islets: Array.from(membershipsByIslet, ([id, memberships]) => {
      const islet = requireEntry(isletById, id, "islet");
      return {
        ...summarize(islet, memberships),
        specialties: listItems(islet.displayedSpecialtyIds),
        creatures: listItems(islet.displayedCreatureIds),
        regions: memberships.map(({ region, neighborIds, exploration }) => ({
          ...region,
          ...(seasons?.has(region.id) && { themeSeasons: seasons.get(region.id) }),
          resources: exploration
            ? isletResources(
                islet,
                starsea.regions.find(({ id }) => id === region.id)!.creatureSpawns,
                tags,
              )
            : null,
          neighbors: Array.from(neighborIds, listNeighbor),
        })),
      };
    }),
  };
}

export type StarseaList = ReturnType<typeof toStarseaList>;
export type StarseaRegionSummary = StarseaList["regions"][number];
export type StarseaIslet = StarseaList["islets"][number];

export function isletDetailImageAspect(illustrated: boolean) {
  return illustrated ? "aspect-video" : "aspect-2/1";
}

export function neighborEncounterIslets(
  starsea: Starsea,
  neighborId: number,
  image: ReturnType<typeof createImageResolver>,
) {
  const { membershipsByIslet, isletById, summarize } = indexStarsea(starsea, image);
  const islets = Array.from(membershipsByIslet).flatMap(([id, memberships]) => {
    const candidates = memberships.filter(({ neighborIds }) => neighborIds.has(neighborId));
    if (!candidates.length) return [];
    const {
      name,
      image: thumbnail,
      regions,
    } = summarize(requireEntry(isletById, id, "islet"), candidates);
    return [
      {
        id,
        name,
        image: thumbnail,
        anchor: encounterAnchor(memberships, regions[0]!),
        regions: regions.map((region) => region.name),
      },
    ];
  });
  const unconfirmedRegions = starsea.regions
    .filter(({ encounters }) =>
      encounters.some(
        (entry) => entry.neighborId === neighborId && entry.candidateIsletIds === null,
      ),
    )
    .map(({ name }) => name);
  return { islets, unconfirmedRegions };
}

export function itemExplorationHints(
  starsea: Starsea,
  itemId: number,
  image: ReturnType<typeof createImageResolver>,
) {
  const { membershipsByIslet, isletById, summarize } = indexStarsea(starsea, image);
  return Array.from(membershipsByIslet).flatMap(([id, memberships]) => {
    const islet = requireEntry(isletById, id, "islet");
    const creature = islet.displayedCreatureIds?.includes(itemId);
    const specialty = islet.displayedSpecialtyIds?.includes(itemId);
    if (!creature && !specialty) return [];
    const summary = summarize(islet, memberships);
    const flowerIds =
      specialty && summary.explorationRegions.length
        ? isletFlowerIds(islet, starsea.flowerSpawns)
        : null;
    const levels = flowerIds?.flatMap((id, index) => (id === itemId ? [index + 1] : []));
    return [
      {
        id,
        name: summary.name,
        image: summary.image,
        ...(levels?.length ? { flowerLevels: levels } : {}),
        creature: Boolean(creature),
        specialty: Boolean(specialty),
        regions: memberships.map(({ region, exploration, neighborIds }) => ({
          name: region.name,
          exploration,
          encounter: neighborIds.size > 0,
        })),
      },
    ];
  });
}

export function toIsletDetail(
  isletId: number,
  starsea: Starsea,
  imageIndex: ImageIndex,
  catalog: Catalog,
  neighbors: Neighbors,
  tags: GameplayTagIndex,
  templates: Vignettes["templates"],
  seasons?: SeasonMarks,
) {
  const image = createImageResolver(imageIndex);
  const { isletById, membershipsByIslet, summarize } = indexStarsea(starsea, image);
  const memberships = membershipsByIslet.get(isletId);
  if (!memberships) return null;
  const islet = requireEntry(isletById, isletId, "islet");
  const items = indexListedItems(catalog.items);
  const projectCard = createCardProjector(items, imageIndex);
  const neighborById = new Map(neighbors.neighbors.map((neighbor) => [neighbor.id, neighbor]));
  const counts = new Map<number, number>();
  for (const [id, entries] of membershipsByIslet) {
    if (!entries.some((entry) => entry.exploration)) continue;
    for (const itemId of displayedIds(requireEntry(isletById, id, "islet"))) {
      counts.set(itemId, (counts.get(itemId) ?? 0) + 1);
    }
  }

  function displayItems(ids: number[] | null) {
    return (
      ids?.flatMap((id) => {
        const item = items.get(id);
        if (!item) return [];
        const card = projectCard(item);
        return [
          {
            id,
            name: item.name,
            ...itemAliases(item, card && items.get(card.targetId)),
            image: image(item.image),
            rarity: item.rarity,
            browsable: hasCatalogItemDetail(item),
            explorationCount: counts.get(id) ?? 0,
            group: isletItemGroup(item, tags),
            card,
          },
        ];
      }) ?? null
    );
  }

  const exploration = memberships.some((entry) => entry.exploration);
  const resources = isletCreatureSpawns(islet, starsea.regions, tags, templates);
  const extraIds = new Set(
    resources.flatMap(({ groups }) =>
      groups.flatMap(({ candidates }) => candidates.map(({ itemId }) => itemId)),
    ),
  );
  for (const id of islet.displayedCreatureIds ?? []) extraIds.delete(id);
  const mining = resources.some(({ categories }) =>
    categories.some(({ id }) => id === mineralTagId),
  );
  return {
    ...summarize(islet, memberships),
    levelWeights: exploration ? islet.levelWeights : [],
    levelFlowerIds: exploration ? isletFlowerIds(islet, starsea.flowerSpawns) : null,
    resources,
    regionalCreatures: displayItems([...extraIds])!,
    mineralSpawns: mining ? mineralSpawnGroups(starsea.mineralSpawns, catalog, image) : [],
    creatures: displayItems(islet.displayedCreatureIds),
    specialties: displayItems(islet.displayedSpecialtyIds),
    regions: memberships.map(({ region, neighborIds }) => ({
      ...region,
      ...(seasons?.has(region.id) && { themeSeasons: seasons.get(region.id) }),
      encounterAnchor: encounterAnchor(memberships, region),
      neighbors: Array.from(neighborIds, (id) =>
        neighborAvatar(requireEntry(neighborById, id, "neighbor"), image),
      ),
    })),
  };
}

export type IsletDetail = NonNullable<ReturnType<typeof toIsletDetail>>;

export function levelProbabilities(weights: readonly number[]) {
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  return weights.map((weight) => weight / total);
}
