import type { createImageResolver } from "@loomix/schema/assets";
import type { Catalog } from "@loomix/schema/catalog";
import type { Neighbors } from "@loomix/schema/neighbors";
import type { Starsea } from "@loomix/schema/starsea";
import { neighborAvatar } from "../neighbors/portrait.ts";
import { hasCatalogItemDetail } from "../omnidex/data/catalog.ts";
import { indexListedItems } from "../omnidex/data/listed-items.ts";
import { cookingItemView } from "../omnidex/dishes/recipe-items.ts";

type Islet = Starsea["islets"][number];
type Region = Starsea["regions"][number];
type StarseaRegion = Pick<Region, "id" | "name" | "galaxyName">;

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

type ResolveImage = ReturnType<typeof createImageResolver>;

function indexStarsea(starsea: Starsea, image: ResolveImage) {
  const isletById = new Map(starsea.islets.map((islet) => [islet.id, islet]));
  const styleById = new Map(starsea.iconStyles.map((style) => [style.id, style]));
  const membershipsByIslet = new Map<number, RegionMembership[]>();

  const regions = starsea.regions.map((source) => {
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
    return region;
  });

  function summarize(islet: Islet, memberships: RegionMembership[]) {
    const style = requireEntry(styleById, islet.iconStyleId, "icon style");
    const illustration = image(islet.illustration);
    return {
      id: islet.id,
      name: islet.name,
      image: illustration ?? image(style.icon),
      illustrated: illustration !== null,
      regions: memberships.map(({ region }) => region),
    };
  }

  return { regions, isletById, membershipsByIslet, summarize };
}

export function starseaDetailImageAspect(illustrated: boolean) {
  return illustrated ? "aspect-video" : "aspect-2/1";
}

function neighborEncounterIslets(
  { membershipsByIslet, isletById, summarize }: ReturnType<typeof indexStarsea>,
  starsea: Starsea,
  neighborId: number,
) {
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

type ExplorationHint = {
  id: number;
  name: string;
  image: string | null;
  creature: boolean;
  specialty: boolean;
  regions: { name: string; exploration: boolean; encounter: boolean }[];
};

function indexExplorationHints({
  membershipsByIslet,
  isletById,
  summarize,
}: ReturnType<typeof indexStarsea>) {
  const byItem = new Map<number, ExplorationHint[]>();
  for (const [id, memberships] of membershipsByIslet) {
    const islet = requireEntry(isletById, id, "islet");
    const creatures = new Set(islet.displayedCreatureIds);
    const specialties = new Set(islet.displayedSpecialtyIds);
    if (!creatures.size && !specialties.size) continue;
    const { name, image } = summarize(islet, memberships);
    const regions = memberships.map(({ region, exploration, neighborIds }) => ({
      name: region.name,
      exploration,
      encounter: neighborIds.size > 0,
    }));
    for (const itemId of new Set([...creatures, ...specialties])) {
      const hints = byItem.get(itemId) ?? [];
      hints.push({
        id,
        name,
        image,
        creature: creatures.has(itemId),
        specialty: specialties.has(itemId),
        regions,
      });
      byItem.set(itemId, hints);
    }
  }
  return byItem;
}

export function createStarseaView(
  starsea: Starsea,
  image: ResolveImage,
  catalog: Pick<Catalog, "items">,
  neighbors: Pick<Neighbors, "neighbors">,
) {
  const index = indexStarsea(starsea, image);
  const { regions, isletById, membershipsByIslet, summarize } = index;
  const itemHints = indexExplorationHints(index);
  const items = indexListedItems(catalog.items);
  const neighborById = new Map(neighbors.neighbors.map((neighbor) => [neighbor.id, neighbor]));

  function displayItems(ids: number[] | null) {
    return (
      ids?.flatMap((id) => {
        const item = items.get(id);
        if (!item) return [];
        return [
          {
            id,
            name: item.name,
            image: image(item.image),
            browsable: hasCatalogItemDetail(item),
            ...cookingItemView(item, items, image),
          },
        ];
      }) ?? null
    );
  }

  return {
    list: {
      regions,
      islets: Array.from(membershipsByIslet, ([id, memberships]) =>
        summarize(requireEntry(isletById, id, "islet"), memberships),
      ),
    },
    itemExplorationHints: (id: number) => itemHints.get(id) ?? [],
    neighborEncounterIslets: (id: number) => neighborEncounterIslets(index, starsea, id),
    detail(isletId: number) {
      const memberships = membershipsByIslet.get(isletId);
      if (!memberships) return null;
      const islet = requireEntry(isletById, isletId, "islet");
      return {
        ...summarize(islet, memberships),
        creatures: displayItems(islet.displayedCreatureIds),
        specialties: displayItems(islet.displayedSpecialtyIds),
        regions: memberships.map(({ region, neighborIds }) => ({
          ...region,
          encounterAnchor: encounterAnchor(memberships, region),
          neighbors: Array.from(neighborIds, (id) =>
            neighborAvatar(requireEntry(neighborById, id, "neighbor"), image),
          ),
        })),
      };
    },
  };
}

export type StarseaView = ReturnType<typeof createStarseaView>;
export type StarseaList = StarseaView["list"];
export type StarseaIslet = StarseaList["islets"][number];
export type StarseaDetail = NonNullable<ReturnType<StarseaView["detail"]>>;
