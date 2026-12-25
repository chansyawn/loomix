import type { SeasonMarks } from "@/features/seasons/relations";
import { searchAliases } from "@loomix/schema/website-resources";
import { m } from "@/paraglide/messages.js";
import type { ConceptImage } from "@/features/omnidex/data/concept-images";
import { createImageResolver, type ImageIndex } from "@loomix/schema/assets";
import {
  isListedItem,
  type Catalog,
  type ItemAmount,
  type ListedItem,
} from "@loomix/schema/catalog";
import { createGameplayTagIndex } from "@loomix/schema/gameplay-tags";
import type { GameplayTagIndex, GameplayTags } from "@loomix/schema/gameplay-tags";
import type { Neighbor, Neighbors } from "@loomix/schema/neighbors";
import { neighborAvatar, resolveNeighborPortrait } from "./portrait";
import { bondLevelsOf } from "./bond";
import { hasCatalogItemDetail } from "@/features/omnidex/data/omnidex";
import { indexListedItems } from "@/features/omnidex/data/listed-items";
import { createCardProjector } from "@/features/omnidex/cards/data";
import { visibleTagIds } from "@/features/omnidex/filters/tags";

type ImageResolver = ReturnType<typeof createImageResolver>;

const bodyTypes = {
  get small() {
    return m.body_small();
  },
  get medium() {
    return m.body_medium();
  },
  get big() {
    return m.body_large();
  },
} as const;
const giftLevels = [
  ["love", m.gift_love],
  ["favor", m.gift_favor],
  ["dislike", m.gift_dislike],
] as const;

export function itemGiftPreferences(
  { neighbors }: Neighbors,
  item: { id: number; tagIds: readonly number[] },
  tagIndex: GameplayTagIndex,
  image: ImageResolver,
) {
  const itemTags = new Set(
    item.tagIds.flatMap((id) => tagIndex.ancestors(id).map((tag) => tag.id)),
  );
  return giftLevels.flatMap(([level, label]) => {
    const name: string = label();
    const matches = neighbors.flatMap((neighbor) => {
      const { itemIds, tagIds } = neighbor.gifts[level];
      const specified = itemIds.includes(item.id);
      const matchedTags = [...new Set(tagIds)].filter((id) => itemTags.has(id));
      if (!specified && !matchedTags.length) return [];
      return [
        {
          ...neighborAvatar(neighbor, image),
          specified,
          tags: matchedTags.flatMap((id) => tagIndex.get(id).displayName ?? []),
        },
      ];
    });
    return matches.length ? [{ level, name, neighbors: matches }] : [];
  });
}

function preferencesOf(
  neighbor: Neighbor,
  listedItems: ReadonlyMap<number, ListedItem>,
  tags: GameplayTagIndex,
  filterableTags: ReadonlySet<number>,
  image: ImageResolver,
  projectCard: ReturnType<typeof createCardProjector>,
  icons: ReadonlyMap<number, ConceptImage | null>,
) {
  return giftLevels.flatMap(([level, label]) => {
    const name: string = label();
    const { itemIds, tagIds } = neighbor.gifts[level];
    const items = itemIds.flatMap((id) => {
      const item = listedItems.get(id);
      return item
        ? [
            {
              id,
              name: item.name,
              recordId: hasCatalogItemDetail(item) ? id : null,
              image: image(item.image),
              rarity: item.rarity,
              card: projectCard(item),
            },
          ]
        : [];
    });
    const names = tagIds.flatMap((id) => {
      const name = tags.get(id).displayName;
      return name ? [{ id, name, filterable: filterableTags.has(id) }] : [];
    });
    if (!items.length && !names.length) return [];
    return [
      {
        level,
        name,
        icon: icons.get({ love: 1, favor: 2, dislike: 4 }[level]) ?? null,
        items,
        tags: names,
      },
    ];
  });
}

export function toNeighborsView(
  database: Neighbors,
  imageIndex: Pick<ImageIndex, "images">,
  catalog: Catalog,
  gameplayTags: GameplayTags,
  icons: ReadonlyMap<number, ConceptImage | null> = new Map(),
  publicTagIds?: ReadonlySet<number>,
  seasons?: SeasonMarks,
) {
  const listedItems = indexListedItems(catalog.items);
  const image = createImageResolver(imageIndex);
  const projectCard = createCardProjector(listedItems, imageIndex);
  function namedAmount({ itemId, quantity }: ItemAmount) {
    const item = listedItems.get(itemId);
    if (!item) return null;
    return {
      itemId,
      name: item.name,
      quantity,
      image: image(item.image),
      rarity: item.rarity,
      browsable: hasCatalogItemDetail(item),
    };
  }
  function houseUpgrade(upgrade: { blueprint: ItemAmount; materials: ItemAmount[] }) {
    const blueprint = namedAmount(upgrade.blueprint);
    const materials = upgrade.materials.flatMap((material) => namedAmount(material) ?? []);
    return {
      blueprint,
      materials,
      materialsIncomplete: blueprint === null || materials.length !== upgrade.materials.length,
    };
  }
  const tags = createGameplayTagIndex(gameplayTags.tags, publicTagIds);
  const filterableTags = visibleTagIds(tags, catalog.items.filter(isListedItem));
  const neighbors = database.neighbors.map((neighbor) => {
    const stars = neighbor.stars.map(({ name, galaxy, galaxyIndex }) => ({
      name,
      galaxy,
      galaxyIndex,
    }));
    const galaxies = [...new Set(stars.flatMap((star) => (star.galaxy ? [star.galaxy] : [])))];
    const { birthday } = neighbor.profile;
    return {
      id: neighbor.id,
      name: neighbor.name,
      ...(seasons?.has(neighbor.id) && { themeSeasons: seasons.get(neighbor.id) }),
      ...searchAliases(neighbor.name, neighbor.profile.nickname, neighbor.profile.englishName),
      bodyType: neighbor.bodyType ? bodyTypes[neighbor.bodyType] : null,
      stars,
      galaxies,
      portrait: resolveNeighborPortrait(neighbor.images, image),
      profile: {
        englishName: neighbor.profile.englishName,
        nickname: neighbor.profile.nickname,
        birthday:
          birthday === null ? null : m.month_day({ month: birthday.month, day: birthday.day }),
      },
      bondLevels: bondLevelsOf(neighbor, database.commonUnlocks),
      house: neighbor.house && {
        stages: neighbor.house.stages.map((stage) => ({
          ...stage,
          image: image(stage.image),
          upgrade: stage.upgrade && houseUpgrade(stage.upgrade),
        })),
      },
      preferences: preferencesOf(
        neighbor,
        listedItems,
        tags,
        filterableTags,
        image,
        projectCard,
        icons,
      ),
      stories: [...neighbor.stories]
        .sort((a, b) => a.chapter - b.chapter)
        .map((story) => ({
          chapter: story.chapter,
          title: story.title,
          unlockLevel: story.unlockLevel,
          readingReward: namedAmount(story.readingReward),
          paragraphs: story.paragraphs.map((paragraph) => ({
            text: paragraph.text,
            layout: paragraph.layout,
            image: image(paragraph.image),
          })),
        })),
    };
  });
  return {
    neighbors,
    galaxies: [
      ...new Map(
        neighbors.flatMap((neighbor) =>
          neighbor.stars.flatMap(({ galaxy, galaxyIndex }) =>
            galaxy && galaxyIndex !== null
              ? [[galaxyIndex, { value: String(galaxyIndex), label: galaxy }] as const]
              : [],
          ),
        ),
      ).values(),
    ].sort((left, right) => Number(left.value) - Number(right.value)),
  };
}

export type NeighborDetail = ReturnType<typeof toNeighborsView>["neighbors"][number];
export type NeighborSummary = Pick<
  NeighborDetail,
  "id" | "name" | "aliases" | "stars" | "galaxies" | "portrait" | "themeSeasons"
>;
export type NeighborsData = {
  neighbors: NeighborSummary[];
  galaxies: { value: string; label: string }[];
};

export function projectNeighborList({
  neighbors,
  galaxies,
}: ReturnType<typeof toNeighborsView>): NeighborsData {
  return {
    neighbors: neighbors.map(({ id, name, aliases, stars, galaxies, portrait, themeSeasons }) => ({
      ...(themeSeasons && { themeSeasons }),
      id,
      name,
      aliases,
      stars,
      galaxies,
      portrait,
    })),
    galaxies,
  };
}
