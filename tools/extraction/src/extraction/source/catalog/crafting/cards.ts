import type { InspoBox, Rarity } from "@loomix/schema/catalog";
import type { IndexedAsset, TableRow } from "../../../types.ts";
import type { ObservedItemOf, SourceProof, WithImageUses } from "../../../model.ts";
import type { EvidenceSource } from "../../../evidence/domain-schema.ts";
import type { imageCollector } from "../../images.ts";
import { cardIcon } from "../card-display.ts";
import type { ContentContext } from "../context.ts";
import { uiSignature } from "../context.ts";
import { localizedSources } from "../collection/evidence.ts";
import { plainText } from "../model.ts";
import type { readCraftingRecipes } from "./read.ts";
import { profile } from "../../../../profile.ts";

export function readInspoCards(
  context: ContentContext,
  recipes: ReturnType<typeof readCraftingRecipes>["recipes"],
  assets: readonly IndexedAsset[],
  images: ReturnType<typeof imageCollector>,
  tagIds: (id: number) => number[],
) {
  const { tables, main } = context;
  const ui = tables.byId(
    profile.roots.ui,
    uiSignature(tables),
    new Set(recipes.map(({ id }) => id)),
  );
  const setRows = tables.byId(profile.roots.inspoBoxes);
  const recipeFields = [
    1,
    ...profile.fields.craftingMaterialSlots.flatMap((field) => [field, field + 1]),
  ];
  const sets = new Map<number, WithImageUses<InspoBox>>();
  const proofs: SourceProof[] = [];
  const source = (row: TableRow | undefined, ...fields: number[]): EvidenceSource[] =>
    localizedSources(tables, row, fields).map(({ file, table, rowOffset, fields }) => ({
      kind: "table",
      file,
      table,
      rowOffset,
      fields,
    }));
  const tableFields = (row: TableRow | undefined, ...fields: number[]) =>
    row
      ? [
          {
            kind: "table" as const,
            file: "prepared/ed.obb",
            table: row.root,
            rowOffset: row.rowOffset,
            fields,
          },
        ]
      : [];
  const proof = (
    owner: SourceProof["owner"],
    id: number,
    field: string,
    value: unknown,
    sources: EvidenceSource[],
  ) =>
    proofs.push({
      owner,
      id,
      field,
      status: value === null ? "unresolved" : "confirmed",
      sources,
      ruleId: `client.catalog.creation_cards.${field}`,
      reasonCode: value === null ? "configuration_missing" : null,
    });

  for (const { inspoBoxId } of recipes) {
    if (inspoBoxId === null || sets.has(inspoBoxId)) continue;
    const row = setRows.get(inspoBoxId)!;
    const name = plainText(tables.text(row, 1));
    if (!name) throw new Error(`Missing creation card set name ${inspoBoxId}`);
    const acquisitionHint = plainText(tables.text(row, 3));
    const use = images.configured(
      { kind: "inspoBox", id: inspoBoxId, field: "image" },
      tables.string(row, 11),
      "illustration",
      tableFields(row, 11),
    );
    proof("inspoBox", inspoBoxId, "name", name, source(row, 1));
    proof("inspoBox", inspoBoxId, "acquisitionHint", acquisitionHint, source(row, 3));
    sets.set(inspoBoxId, { id: inspoBoxId, name, acquisitionHint, image: { use } });
  }

  const backgrounds = new Map(
    profile.inspoCardBackgrounds.map(({ rarity, reference, pathId }) => {
      const sprite = assets.find(
        (asset) =>
          asset.Type === "Sprite" &&
          asset.Source === profile.inspoCardBackgroundSource &&
          asset.PathID === pathId &&
          asset.Name === reference,
      );
      if (!sprite?.Container) throw new Error(`Missing creation card sprite ${reference}`);
      return [
        rarity,
        {
          reference,
          assetType: "Sprite" as const,
          source: sprite.Source,
          pathId: sprite.PathID,
          container: sprite.Container,
          resourceName: reference,
        },
      ];
    }),
  );
  const cards = recipes.map(
    ({ id, inspoBoxId, row, productItemId, craftingMaterials }): ObservedItemOf<"inspoCard"> => {
      const mainRow = main.get(id)!;
      const uiRow = ui.get(id);
      const name = plainText(tables.text(mainRow, 1));
      if (!name) throw new Error(`Missing creation card name ${id}`);
      const description = plainText(tables.text(uiRow, 27));
      const rarity = uiRow ? tables.uint(uiRow, 15, 0) : null;
      if (rarity !== null && !context.vocabulary.rarityLabels.has(rarity))
        throw new Error(`Unknown creation card rarity ${id}:${rarity}`);
      const icon = cardIcon(context, images, id, uiRow, tableFields(uiRow, 4, 5));
      const sprite = rarity === null ? undefined : backgrounds.get(rarity);
      const background = sprite
        ? images.need(
            { kind: "item", id, field: "front.background" },
            [sprite],
            "card-background",
            [
              ...tableFields(uiRow, 15),
              { kind: "asset", file: sprite.source, pathId: sprite.pathId },
            ],
            "configured_resource_missing",
            true,
          )
        : null;
      const craftingRecipe = { productItemId, craftingMaterials };
      proof("item", id, "kind", "inspoCard", tableFields(mainRow, 2));
      proof("item", id, "name", name, source(mainRow, 1));
      proof("item", id, "description", description, source(uiRow, 27));
      proof("item", id, "rarity", rarity, tableFields(uiRow, 15));
      proof("item", id, "inspoBoxId", inspoBoxId, tableFields(row, 3));
      proof("item", id, "craftingRecipe", craftingRecipe, tableFields(row, ...recipeFields));
      return {
        id,
        kind: "inspoCard",
        name,
        description,
        rarity: rarity as Rarity | null,
        tagIds: tagIds(id),
        image: { use: icon },
        front: { background: background ? { use: background } : null },
        inspoBoxId,
        craftingRecipe,
      };
    },
  );
  return { cards, sets: [...sets.values()].sort((a, b) => a.id - b.id), proofs };
}
