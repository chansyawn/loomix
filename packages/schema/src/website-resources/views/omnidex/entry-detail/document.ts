import { z } from "zod";
import { CollectionMemberKindSchema, ItemSchema } from "@loomix/schema/catalog";
import { HairDyeingSchema } from "@loomix/schema/hair-dyeing";
import { IdSchema as id } from "@loomix/schema/common";
import { catalogCategory } from "../category.ts";
import {
  category,
  entryLink,
  entryName,
  entrySummary,
  image,
  ingredientItem,
  ingredientTag,
  purchaseQuotes,
  textList,
} from "../data/document-fields.ts";
import { catalogDestination, catalogDetailModel, destinationParams } from "./document-model.ts";

const listedKind = z
  .enum(ItemSchema.options.map((option) => option.shape.kind.value))
  .exclude([
    "reference",
    "inspoCard",
    "cookingRecipeItem",
    "appearanceUnlockCard",
    "neighborHouseBlueprint",
  ]);
const acquisition = z.strictObject({ acquisitionHints: textList });
const header = entrySummary.extend({
  category,
  colors: z.string().array(),
  materials: z.string().array(),
  styles: z.string().array(),
  record: z.union([
    acquisition.extend({ kind: listedKind }),
    acquisition.extend({ memberKind: CollectionMemberKindSchema }),
  ]),
});
const overviewTag = z.object({ id: id.nullable(), name: z.string(), filterable: z.boolean() });
const overview = z.object({
  tagGroups: z.object({ label: z.string(), tags: overviewTag.array() }).array(),
  detailTags: z.object({
    origin: overviewTag.array(),
    furnitureType: overviewTag.array(),
    furnitureSize: overviewTag.array(),
  }),
  filterTags: overviewTag.extend({ id }).array(),
  memberships: entryLink.extend({ kind: CollectionMemberKindSchema }).array(),
  ingredientTags: ingredientTag.array(),
  hasUnconfirmedMembership: z.boolean(),
});
const avatar = entryName.extend({ avatar: image });
const gameplayUse = z.object({ key: id, name: z.string(), image });
const catalogUses = gameplayUse.extend({ destination: catalogDestination }).array();
const vignetteUses = gameplayUse
  .extend({ destination: z.object({ to: z.literal("/vignettes/$id"), params: destinationParams }) })
  .array();
const dyeGroup = entryName.extend({
  color: z.string(),
  swatches: z.object({ id, color: z.string() }).array(),
});
const dyeFlower = ingredientItem.partial().required({ id: true, name: true, image: true }).extend({
  quality: z.number().nullable(),
  tag: z.string().optional(),
});
const relations = z.object({
  gifts: z
    .object({
      level: z.enum(["love", "favor", "dislike"]),
      name: z.enum(["喜爱", "好感", "反感"]),
      neighbors: avatar.extend({ specified: z.boolean(), tags: z.string().array() }).array(),
    })
    .array(),
  islets: entryLink
    .extend({
      creature: z.boolean(),
      specialty: z.boolean(),
      regions: z
        .object({ name: z.string(), exploration: z.boolean(), encounter: z.boolean() })
        .array(),
    })
    .array(),
  vignettes: z.object({ placements: vignetteUses, related: entryLink.array() }),
  flowerDyeing: z
    .object({
      tag: z.string(),
      results: z
        .object({
          group: dyeGroup,
          single: z.boolean(),
          partners: z.object({ tag: z.string(), flowers: dyeFlower.array() }).array(),
        })
        .array(),
    })
    .nullable()
    .optional(),
  utilityDyeing: z
    .object({
      groupId: id,
      name: z.string().nullable(),
      field: z.enum(["unlockCost", "dyeCost"]),
      quantity: id,
    })
    .array()
    .optional(),
});
const swatch = z.object({
  id,
  color: z.string(),
  image,
  kind: HairDyeingSchema.shape.colorBlocks.element.shape.visualKind,
});
const cost = z.union([
  ingredientItem
    .pick({ id: true, name: true, image: true, browsable: true })
    .extend({ quantity: id }),
  z.literal("unlisted"),
  z.null(),
]);
const hairDyeing = entryName.extend({
  groups: entryLink
    .extend({
      color: z.string(),
      swatches: swatch.array(),
      unlockCost: cost,
      dyeCost: cost,
    })
    .array(),
  defaultSwatch: swatch.nullable(),
});

export const CatalogDetailDocumentSchema = z
  .object({
    record: header,
    model: catalogDetailModel,
    overview,
    owner: avatar.nullable().optional(),
    quotes: purchaseQuotes.optional(),
    uses: z.object({ crafting: catalogUses, cooking: catalogUses }).optional(),
    relations: relations.optional(),
    hairDyeing: hairDyeing.array().optional(),
    toolSkin: z.literal(true).optional(),
  })
  .refine(({ record, model }) => record.id === model.detail.record.id, {
    path: ["model", "detail", "record", "id"],
    message: "Catalog detail identity mismatch",
  })
  .refine(
    ({ record, model }) => {
      const expected = catalogCategory(record.record);
      return (
        record.category === expected &&
        model.category === (expected === "neighborOutfit" ? "dressUp" : expected)
      );
    },
    { path: ["model", "category"], message: "Catalog detail category mismatch" },
  );

export type CatalogDetailDocument = z.infer<typeof CatalogDetailDocumentSchema>;
export type CatalogHeader = z.infer<typeof header>;
export type CatalogRelations = z.infer<typeof relations>;
