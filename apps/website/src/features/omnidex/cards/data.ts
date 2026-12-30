import { imageKey, type ImageIndex } from "@loomix/schema/assets";
import { searchAliases } from "@loomix/schema/website-resources";
import {
  catalogCardTarget,
  type Catalog,
  type AcquisitionHint,
  type CatalogCardKind,
  type Item,
} from "@loomix/schema/catalog";
import type { ItemAmount } from "@loomix/schema/catalog";
import type { CardFaceData } from "@/features/resources/card-face-image";

export type CardReference = {
  kind: CatalogCardKind;
  targetId: number;
  face: CardFaceData;
};

export type CardView = CardReference & {
  id: number;
  name: string;
  description: string | null;
  acquisitionHints: readonly AcquisitionHint[] | null;
};

export type InspoCardView = CardView & {
  kind: "inspoCard";
  craftingMaterials: ItemAmount[] | null;
  inspoBoxName: string | null;
  inspoBoxHint: string | null;
};

export function withCardAliases<T extends { name: string; aliases?: string[] }>(
  target: T,
  cards: readonly Pick<CardView, "name">[],
) {
  if (!cards.length) return target;
  const names = cards.map((card) => card.name);
  return { ...target, ...searchAliases(target.name, ...(target.aliases ?? []), ...names) };
}

export function createCardProjector(
  items: ReadonlyMap<number, Item>,
  imageIndex: Pick<ImageIndex, "images">,
) {
  const images = new Map(imageIndex.images.map((image) => [imageKey(image), image]));
  const resolve = (image: Item["image"]) => (image ? images.get(imageKey(image)) : undefined);
  const appearanceFrames = new Set<ReturnType<typeof resolve>>();
  for (const item of items.values()) {
    if (item.kind !== "appearanceUnlockCard" || !item.front) continue;
    const frame = resolve(item.front.background);
    if (frame) appearanceFrames.add(frame);
  }
  const [appearanceFrame] = appearanceFrames;
  return (item: Item): CardView | undefined => {
    const relation = catalogCardTarget(item, items);
    if (!relation) return;
    const { card, target } = relation;
    let background = resolve(card.front?.background ?? null);
    if (!background && card.kind === "appearanceUnlockCard") {
      if (appearanceFrames.size > 1) throw new Error("外观解锁卡存在多种卡底，需重新确认兜底卡面");
      background = appearanceFrame;
    }
    const foreground =
      card.kind === "cookingRecipeItem"
        ? (resolve(card.image) ?? resolve(target.image))
        : (resolve(target.image) ?? resolve(card.image));
    return {
      id: card.id,
      name: card.name,
      description: card.description,
      kind: card.kind,
      targetId: target.id,
      acquisitionHints: card.acquisitionHints,
      face: {
        background: background
          ? { file: background.file, width: background.width, height: background.height }
          : null,
        foreground: foreground?.file ?? null,
      },
    };
  };
}

export function indexOmnidexCards(catalog: Catalog, imageIndex: ImageIndex) {
  const project = createCardProjector(
    new Map(catalog.items.map((item) => [item.id, item])),
    imageIndex,
  );
  const boxes = new Map(catalog.inspoBoxes.map((box) => [box.id, box]));
  const byId = new Map<number, CardReference>();
  const byTarget = new Map<number, CardView[]>();
  const inspoByTarget = new Map<number, InspoCardView[]>();
  for (const item of catalog.items) {
    const card = project(item);
    if (!card) continue;
    const { kind, targetId, face } = card;
    byId.set(card.id, { kind, targetId, face });
    const cards = byTarget.get(targetId);
    if (cards) cards.push(card);
    else byTarget.set(targetId, [card]);
    if (item.kind === "inspoCard") {
      const box = item.inspoBoxId === null ? undefined : boxes.get(item.inspoBoxId);
      const inspoCard: InspoCardView = {
        ...card,
        kind: item.kind,
        craftingMaterials: item.craftingRecipe.craftingMaterials,
        inspoBoxName: box?.name ?? null,
        inspoBoxHint: box?.acquisitionHint ?? null,
      };
      const inspo = inspoByTarget.get(targetId);
      if (inspo) inspo.push(inspoCard);
      else inspoByTarget.set(targetId, [inspoCard]);
    }
  }
  for (const cards of byTarget.values()) cards.sort((left, right) => left.id - right.id);
  for (const cards of inspoByTarget.values()) cards.sort((left, right) => left.id - right.id);
  return { byId, byTarget, inspoByTarget };
}
