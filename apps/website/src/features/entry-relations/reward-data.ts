import type { ItemAmount, Rarity, RewardDisplay } from "@loomix/schema/catalog";
import type { CardReference } from "@/features/omnidex/cards/data";
import type { OmnidexIndex } from "@/features/omnidex/data/omnidex";
import type { SeasonTagged } from "@/features/seasons/relations";

export type RewardItem = SeasonTagged & {
  id: number;
  name: string;
  image: string | null;
  rarity: Rarity | null;
  aliases?: string[];
  card?: CardReference;
  houseNeighborId?: number;
  browsable?: false;
  displayKind?: RewardDisplay["kind"];
  description?: string | null;
};
export type RewardAmount = { item: RewardItem; quantity: number };

export function createRewardProjector(index: OmnidexIndex, houses: ReadonlyMap<number, number>) {
  const { catalog, indexes } = index;
  const displays = new Map(catalog.rewardDisplays.map((display) => [display.id, display]));
  const items = new Map(index.browseItems.map((item) => [item.id, item]));
  const collections = new Map(catalog.collections.map((collection) => [collection.id, collection]));
  const cache = new Map<number, RewardItem>();
  function resolve(id: number): RewardItem {
    const display = displays.get(id);
    if (display)
      return {
        id,
        name: display.name,
        image: index.image(display.image),
        rarity: null,
        browsable: false,
        displayKind: display.kind,
        description: display.description,
      };
    const record = items.get(id) ?? collections.get(id);
    if (!record) throw new Error(`奖励条目不存在：${id}`);
    const card = indexes.cards.byId.get(id);
    const houseNeighborId = houses.get(id);
    if (!index.byId.get(id) && !card && houseNeighborId === undefined)
      throw new Error(`奖励条目缺少详情目标：${id}`);
    const { description: _description, ...summary } = indexes.base(record);
    return { ...summary, card, houseNeighborId };
  }
  function item(id: number) {
    let projected = cache.get(id);
    if (!projected) {
      projected = resolve(id);
      cache.set(id, projected);
    }
    return projected;
  }
  function amount({ itemId, quantity }: ItemAmount): RewardAmount {
    return { item: item(itemId), quantity };
  }
  function hintedItem(id: number) {
    return { ...item(id), hints: items.get(id)?.acquisitionHints ?? null };
  }
  return { item, amount, hintedItem, collections, cards: indexes.cards };
}
export type RewardProjector = ReturnType<typeof createRewardProjector>;
