import { profile } from "../../../profile.ts";
import { groupBy } from "../../../workflow/group-by.ts";
import type { FieldEvidence } from "../../evidence/domain-schema.ts";
import { fieldSource } from "../../evidence/table.ts";
import type { ObservedItemOf, SourceProof } from "../../model.ts";
import type { DyeingObservation } from "../hair-dyeing/read.ts";
import type { imageCollector } from "../images.ts";
import type { ContentContext } from "./context.ts";
import { readRelatedItemDetails } from "./related-item-details.ts";
import { plainText } from "./model.ts";
import type { PurchaseCatalog } from "@loomix/schema/catalog";

export function readUtilityItems(
  { tables, main }: Pick<ContentContext, "tables" | "main">,
  admitted: ReadonlySet<number>,
  hairDyeing: Pick<DyeingObservation, "data" | "proofs">,
  purchases: PurchaseCatalog,
  purchaseProofs: readonly FieldEvidence[],
  images: Pick<ReturnType<typeof imageCollector>, "configured">,
  tagIds: (id: number) => number[],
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
  const displays = groupBy(tables.rows(profile.roots.ui), (row) => tables.id(row));
  const proofs: SourceProof[] = [];
  const items: ObservedItemOf<"utilityItem">[] = [];
  const ruleId = "client.catalog.utility_item";
  for (const [id, entries] of uses) {
    const mainRow = main.get(id);
    const type = tables.uint(mainRow, profile.fields.items.type);
    const sources = entries.flatMap(({ proof, sourceId }) => {
      if (!proof || proof.status !== "confirmed")
        throw new Error(`Missing utility item source ${id}:${sourceId}`);
      return proof.sources;
    });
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
    proofs.push({
      owner: "item",
      id,
      field: "kind",
      status: "confirmed",
      sources: [fieldSource(mainRow, [0, profile.fields.items.type]), ...sources],
      ruleId,
      reasonCode: null,
    });
    const paths = rows.map((row) => [
      ...new Set([4, 5].flatMap((field) => tables.string(row, field) || [])),
    ]);
    if (paths.some((path) => path.join("\0") !== paths[0]?.join("\0")))
      throw new Error(`Conflicting utility item icons ${id}`);
    const image = {
      use: images.configured(
        { kind: "item", id, field: "image" },
        paths[0] ?? [],
        "icon",
        rows.length
          ? rows.map((row) => fieldSource(row, [0, 4, 5]))
          : [{ kind: "tableScan", file: "prepared/ed.obb", table: profile.roots.ui }],
        false,
        true,
      ),
    };
    items.push({ ...details, kind: "utilityItem", tagIds: tagIds(id), image });
  }
  return { items, proofs };
}
