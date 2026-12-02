import { profile } from "../../../profile.ts";
import { groupBy } from "../../../workflow/group-by.ts";
import { fieldSource, uintSource } from "../../evidence/table.ts";
import type { ObservedItemOf, SourceProof } from "../../model.ts";
import type { IndexedAsset, Row } from "../../types.ts";
import type { imageCollector } from "../images.ts";
import type { ContentContext } from "./context.ts";
import { isPlaceholderIcon } from "./card-display.ts";
import { plainText } from "./model.ts";
import { readRelatedItemDetails } from "./related-item-details.ts";

type Diagnostic = {
  id: number;
  targetId: number | null;
  rowOffset: number;
  reason:
    | "missing_target"
    | "outside_appearances"
    | "unresolved_card_name"
    | "foreground_placeholder"
    | "foreground_mismatch"
    | "background_unresolved";
};

export function readAppearanceUnlockCards(
  { tables, main }: Pick<ContentContext, "tables" | "main">,
  appearances: readonly ObservedItemOf<"appearance">[],
  assets: readonly IndexedAsset[],
  images: Pick<ReturnType<typeof imageCollector>, "need">,
  tagIds: (id: number) => number[],
) {
  const { tables: roots, fields, spriteAtlas, cardType } = profile.appearance;
  const configs = tables.byId(roots.cards);
  const targets = new Map(appearances.map((appearance) => [appearance.id, appearance]));
  const icons = (row: Row) => [4, 5].map((field) => tables.string(row, field));
  const displays = groupBy(tables.rows(profile.roots.ui), (row) => tables.id(row));
  const sprites = assets.filter(
    (asset) => asset.Type === "Sprite" && asset.Container === spriteAtlas,
  );
  const diagnostics: Diagnostic[] = [];
  const proofs: SourceProof[] = [];
  const items: ObservedItemOf<"appearanceUnlockCard">[] = [];
  const ruleId = "client.catalog.appearance_unlock_card";
  for (const row of configs.values()) {
    const id = tables.id(row);
    const item = main.get(id);
    if (!item || tables.uint(item, profile.fields.items.type) !== cardType) continue;
    const targetId = tables.uint(row, fields.cardItem);
    const note = (reason: Diagnostic["reason"]) =>
      diagnostics.push({ id, targetId, rowOffset: row.rowOffset, reason });
    if (!targetId || !main.has(targetId)) {
      note("missing_target");
      continue;
    }
    if (!targets.has(targetId)) {
      note("outside_appearances");
      continue;
    }
    if (id === targetId) throw new Error(`Appearance unlock card targets itself ${id}`);
    if (!plainText(tables.text(item, profile.fields.items.name))) {
      note("unresolved_card_name");
      continue;
    }
    const cardRows = displays.get(id) ?? [];
    const targetRows = displays.get(targetId) ?? [];
    const cardIcons = icons(cardRows[0]);
    const targetIcons = icons(targetRows[0]);
    const name = tables.string(row, fields.cardBackground);
    const matches = sprites.filter((sprite) => sprite.Name === name);
    const overlays = matches.filter((sprite) => sprite.Source.includes("/Persistent/"));
    const active = overlays.length ? overlays : matches;
    const sprite = active[0];
    let front: ObservedItemOf<"appearanceUnlockCard">["front"] = null;
    let faceIssue: Diagnostic["reason"] | null = null;
    if (!cardIcons.some((icon) => icon && !isPlaceholderIcon(icon)))
      faceIssue = "foreground_placeholder";
    else if (
      !targets.get(targetId)?.image ||
      !cardRows
        .concat(targetRows)
        .every((display) => icons(display).every((icon, index) => icon === targetIcons[index]))
    )
      faceIssue = "foreground_mismatch";
    else if (
      !name ||
      !sprite ||
      new Set(active.map((entry) => `${entry.Source}:${entry.PathID}`)).size !== 1
    )
      faceIssue = "background_unresolved";
    else {
      const use = images.need(
        { kind: "item", id, field: "front.background" },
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
      front = { background: { use } };
    }
    const relation = [uintSource(row, 0, id), uintSource(row, fields.cardItem, targetId)];
    if (faceIssue) {
      note(faceIssue);
      proofs.push({
        owner: "item",
        id,
        field: "front",
        status: "unresolved",
        sources: [
          fieldSource(row, [0, fields.cardItem, fields.cardBackground]),
          ...[...cardRows, ...targetRows].map((display) => fieldSource(display, [0, 4, 5])),
        ],
        ruleId,
        reasonCode: faceIssue,
      });
    }
    proofs.push(
      {
        owner: "item",
        id,
        field: "image",
        status: "absent",
        sources: relation,
        ruleId,
        reasonCode: "appearance_card_uses_target_icon",
      },
      {
        owner: "item",
        id,
        field: "unlocksAppearanceId",
        status: "confirmed",
        sources: relation,
        ruleId,
        reasonCode: null,
      },
      {
        owner: "item",
        id,
        field: "kind",
        status: "confirmed",
        sources: [fieldSource(item, [0, profile.fields.items.type]), ...relation],
        ruleId,
        reasonCode: null,
      },
    );
    items.push({
      ...readRelatedItemDetails(tables, id, item, cardRows, proofs, ruleId),
      kind: "appearanceUnlockCard",
      unlocksAppearanceId: targetId,
      image: null,
      front,
      tagIds: tagIds(id),
    });
  }
  return { items, diagnostics, proofs };
}
