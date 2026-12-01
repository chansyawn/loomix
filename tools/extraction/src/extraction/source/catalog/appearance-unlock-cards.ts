import type { ItemOf } from "@loomix/schema/catalog";
import { profile } from "../../../profile.ts";
import { fieldSource, uintSource } from "../../evidence/table.ts";
import type { WithImageUses, SourceProof } from "../../model.ts";
import type { IndexedAsset, Row } from "../../types.ts";
import type { imageCollector } from "../images.ts";
import type { ContentContext } from "./context.ts";
import { isPlaceholderIcon } from "./card-display.ts";

export function readAppearanceUnlockCards(
  { tables, main }: Pick<ContentContext, "tables" | "main">,
  references: readonly WithImageUses<ItemOf<"reference">>[],
  appearances: ReadonlySet<number>,
  assets: readonly IndexedAsset[],
  images: Pick<ReturnType<typeof imageCollector>, "need">,
) {
  const { tables: roots, fields, spriteAtlas } = profile.appearance;
  const configs = tables.byId(roots.cards, undefined, new Set(references.map(({ id }) => id)));
  const displayIds = new Set<number>();
  for (const [id, row] of configs) {
    const target = tables.uint(row, fields.cardItem);
    if (id !== null && target && appearances.has(target)) {
      displayIds.add(id);
      displayIds.add(target);
    }
  }
  const icons = (row: Row) => [4, 5].map((field) => tables.string(row, field));
  const displays = tables.byId(profile.roots.ui, icons, displayIds);
  const sprites = assets.filter(
    (asset) => asset.Type === "Sprite" && asset.Container === spriteAtlas,
  );
  const exclusions: { id: number; targetId: number; rowOffset: number }[] = [];
  const proofs: SourceProof[] = [];
  const items = references.map((card) => {
    const row = configs.get(card.id);
    const targetId = tables.uint(row, fields.cardItem);
    if (!row || !targetId) return card;
    if (!main.has(targetId))
      throw new Error(
        `Dangling appearance unlock card ${card.id}: ${roots.cards}.${fields.cardItem} = ${targetId}`,
      );
    if (!appearances.has(targetId)) {
      exclusions.push({ id: card.id, targetId, rowOffset: row.rowOffset });
      return card;
    }
    const targetIcons = icons(displays.get(targetId));
    const cardIcons = icons(displays.get(card.id));
    if (
      !cardIcons.some((icon) => icon && !isPlaceholderIcon(icon)) ||
      cardIcons.some((icon, index) => icon !== targetIcons[index])
    )
      throw new Error(
        `Appearance unlock card ${card.id}: inconsistent ${profile.roots.ui}.4/5 for ${targetId}`,
      );
    const name = tables.string(row, fields.cardBackground);
    const matches = sprites.filter((sprite) => sprite.Name === name);
    const overlays = matches.filter((sprite) => sprite.Source.includes("/Persistent/"));
    const active = overlays.length ? overlays : matches;
    const sprite = active[0];
    if (
      !name ||
      !sprite ||
      new Set(active.map((entry) => `${entry.Source}:${entry.PathID}`)).size !== 1
    )
      throw new Error(
        `Appearance unlock card ${card.id}: missing or ambiguous ${roots.cards}.${fields.cardBackground} sprite ${name}`,
      );
    const use = images.need(
      { kind: "item", id: card.id, field: "front.background" },
      [
        {
          reference: name,
          assetType: "Sprite",
          source: sprite.Source,
          pathId: sprite.PathID,
          container: spriteAtlas,
          resourceName: name,
        },
      ],
      "card-background",
      [fieldSource(row, [0, fields.cardBackground])],
      "configured_resource_missing",
      true,
    );
    proofs.push({
      owner: "item",
      id: card.id,
      field: "unlocksAppearanceId",
      status: "confirmed",
      sources: [uintSource(row, 0, card.id), uintSource(row, fields.cardItem, targetId)],
      ruleId: "client.catalog.appearance_unlock_card",
      reasonCode: null,
    });
    return { ...card, unlocksAppearanceId: targetId, front: { background: { use } } };
  });
  return { items, exclusions, proofs };
}
