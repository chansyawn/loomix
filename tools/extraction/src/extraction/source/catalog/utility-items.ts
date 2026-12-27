import { profile } from "../../../profile.ts";
import { groupBy } from "../../../workflow/group-by.ts";
import type { EvidenceSource, FieldProvenance } from "../../evidence/domain-schema.ts";
import { fieldSource } from "../../evidence/table.ts";
import type { ObservedItemOf, SourceProof } from "../../model.ts";
import type { DyeingObservation } from "../hair-dyeing/read.ts";
import type { imageCollector } from "../images.ts";
import type { ContentContext } from "./context.ts";
import type { ObservedGiftBox } from "./gift-boxes.ts";
import { readItemDescription, readRelatedItemDetails } from "./related-item-details.ts";
import { plainText, splitTags } from "./model.ts";
import { fertilizerUseTags } from "@loomix/schema/gameplay-tags";
import type { PurchaseCatalog } from "@loomix/schema/catalog";

export function readFertilizerUses({
  tables,
  main,
  gameplayTags,
}: Pick<ContentContext, "tables" | "main" | "gameplayTags">) {
  const result = new Map<number, EvidenceSource[]>();
  const useTags = fertilizerUseTags(gameplayTags.index);
  const displays = groupBy(tables.rows(profile.roots.ui), (row) => tables.id(row));
  for (const row of main.values()) {
    const field = profile.fields.items.tagType;
    const tags = splitTags(tables.string(row, field)).flatMap((name) => {
      const tag = gameplayTags.index.findByName(name);
      return tag && useTags.has(tag.id) ? [tag] : [];
    });
    if (!tags.length) continue;
    const id = tables.id(row);
    const { description, proof } = readItemDescription(
      tables,
      id,
      displays.get(id) ?? [],
      "client.catalog.utility_item",
    );
    if (description)
      result.set(id, [
        fieldSource(row, [0, field]),
        ...tags.flatMap((tag) => gameplayTags.sources(tag.id)),
        ...proof.sources,
      ]);
  }
  return result;
}

export function readUtilityItems(
  { tables, main }: Pick<ContentContext, "tables" | "main">,
  admitted: ReadonlySet<number>,
  hairDyeing: Pick<DyeingObservation, "data" | "proofs">,
  purchases: PurchaseCatalog,
  purchaseProofs: readonly FieldProvenance[],
  images: Pick<ReturnType<typeof imageCollector>, "itemIcon">,
  tagIds: (id: number) => number[],
  {
    fertilizers = new Map(),
    giftBoxes = new Map(),
  }: {
    fertilizers?: ReadonlyMap<number, EvidenceSource[]>;
    giftBoxes?: ReadonlyMap<number, ObservedGiftBox>;
  } = {},
) {
  const unlockProofs = new Map(
    hairDyeing.proofs
      .filter(
        ({ entity, fieldPath }) =>
          entity.collection === "hairDyeing.colorGroups" && fieldPath === "unlock",
      )
      .map((proof) => [proof.entity.id, proof]),
  );
  const paymentProofs = new Map(
    purchaseProofs
      .filter(({ fieldPath }) => fieldPath === "currencyItemId")
      .map((proof) => [proof.entity.id, proof]),
  );
  const uses = groupBy(
    [
      ...hairDyeing.data.colorGroups.flatMap(({ id, unlock }) =>
        [...new Set([unlock.unlockCost?.itemId, unlock.dyeCost?.itemId])].flatMap((itemId) =>
          itemId === undefined ? [] : [{ itemId, proof: unlockProofs.get(id), sourceId: id }],
        ),
      ),
      ...purchases.purchaseOffers.map(({ id, currencyItemId }) => ({
        itemId: currencyItemId,
        proof: paymentProofs.get(id),
        sourceId: id,
      })),
    ],
    ({ itemId }) => itemId,
  );
  const currencies = new Set(purchases.purchaseOffers.map(({ currencyItemId }) => currencyItemId));
  const keepsakeUses = new Map<number, EvidenceSource[]>();
  for (const [table, fields] of [
    [698, [4, 6]],
    [696, [3]],
  ] as const) {
    for (const row of tables.rows(table)) {
      for (const field of fields) {
        const id = tables.uint(row, field);
        if (!id) continue;
        currencies.add(id);
        const evidence = keepsakeUses.get(id) ?? [];
        evidence.push(fieldSource(row, [0, field]));
        keepsakeUses.set(id, evidence);
      }
    }
  }
  const displays = groupBy(tables.rows(profile.roots.ui), (row) => tables.id(row));
  const proofs: SourceProof[] = [];
  const items: ObservedItemOf<"utilityItem">[] = [];
  const ruleId = "client.catalog.utility_item";
  for (const id of new Set([
    ...uses.keys(),
    ...fertilizers.keys(),
    ...keepsakeUses.keys(),
    ...giftBoxes.keys(),
  ])) {
    const entries = uses.get(id) ?? [];
    const mainRow = main.get(id);
    const type = tables.uint(mainRow, profile.fields.items.type);
    const sources = entries.flatMap(({ proof, sourceId }) => {
      if (!proof || proof.status !== "confirmed")
        throw new Error(`Missing utility item source ${id}:${sourceId}`);
      return proof.sources;
    });
    sources.push(...(fertilizers.get(id) ?? []), ...(keepsakeUses.get(id) ?? []));
    const box = giftBoxes.get(id);
    if (box) sources.push(...box.evidence);
    if (
      !mainRow ||
      !plainText(tables.text(mainRow, profile.fields.items.name)) ||
      type === null ||
      (currencies.has(id) && type !== 99)
    )
      throw new Error(
        `Invalid utility item identity ${id} from ${entries.map(({ sourceId }) => sourceId).join(", ")}`,
      );
    if (admitted.has(id)) continue;
    const rows = displays.get(id) ?? [];
    const details = readRelatedItemDetails(tables, id, mainRow, rows, proofs, ruleId);
    if (box)
      proofs.push({
        owner: "item",
        id,
        field: "giftBox",
        status: "confirmed",
        sources: box.evidence,
        ruleId: "client.catalog.gift_box",
        reasonCode: null,
      });
    proofs.push({
      owner: "item",
      id,
      field: "kind",
      status: "confirmed",
      sources: [fieldSource(mainRow, [0, profile.fields.items.type]), ...sources],
      ruleId,
      reasonCode: null,
    });
    const { largeIcon, smallIcon } = profile.fields.ui;
    const paths = rows.map((row) => [
      ...new Set([largeIcon, smallIcon].flatMap((field) => tables.string(row, field) || [])),
    ]);
    if (paths.some((path) => path.join("\0") !== paths[0]?.join("\0")))
      throw new Error(`Conflicting utility item icons ${id}`);
    const image = {
      use: images.itemIcon(
        id,
        paths[0] ?? [],
        rows.length
          ? rows.map((row) => fieldSource(row, [0, 4, 5]))
          : [{ kind: "tableScan", file: "prepared/ed.obb", table: profile.roots.ui }],
      ),
    };
    items.push({
      ...details,
      kind: "utilityItem",
      tagIds: tagIds(id),
      image,
      ...(box && { giftBox: box.giftBox }),
    });
  }
  return { items, proofs };
}
