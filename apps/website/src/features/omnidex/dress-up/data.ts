import { readPage } from "@/features/resources/reader";
import type { DressUpData } from "@loomix/schema/website-views/omnidex/dress-up/data";
export type { DressUpData, DressUpRow } from "@loomix/schema/website-views/omnidex/dress-up/data";

export async function loadDressUp(): Promise<DressUpData> {
  const { categoryIcons, partIcons, ...data } = await readPage("lists/dress-up");
  return { ...data, categoryIcons: new Map(categoryIcons), partIcons: new Map(partIcons) };
}
