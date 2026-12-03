import { readPage } from "@/features/resources/reader";
import type { FurnitureData as Projection } from "@loomix/schema/website-views/omnidex/furniture/data";
import type { StaticDocuments } from "@loomix/schema/website-views/documents";

export type FurnitureData = Pick<Projection, "categoryIcons" | "typeIcons" | "sets"> &
  Pick<StaticDocuments["lists/furniture"], "items">;

export async function loadFurniture(): Promise<FurnitureData> {
  const { categoryIcons, typeIcons, ...data } = await readPage("lists/furniture");
  return { ...data, categoryIcons: new Map(categoryIcons), typeIcons: new Map(typeIcons) };
}
