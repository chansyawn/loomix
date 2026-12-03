import { readPage } from "@/features/resources/reader";
import type { CreaturesData } from "@loomix/schema/website-views/omnidex/creatures/data";
export type { CreaturesData } from "@loomix/schema/website-views/omnidex/creatures/data";

export async function loadCreatures(): Promise<CreaturesData> {
  const { categoryIcons, habitIcons, ...data } = await readPage("lists/creatures");
  return { ...data, categoryIcons: new Map(categoryIcons), habitIcons: new Map(habitIcons) };
}
