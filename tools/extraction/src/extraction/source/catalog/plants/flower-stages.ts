import { profile } from "../../../../profile.ts";
import { groupBy } from "../../../../workflow/group-by.ts";
import { fieldSource, textSource } from "../../../evidence/table.ts";
import type { TableRow } from "../../../types.ts";
import type { ContentContext } from "../context.ts";
import { plainText, splitTags } from "../model.ts";

type FlowerContext = Pick<ContentContext, "tables" | "main">;

function hybridSeedlings({ tables, main }: FlowerContext) {
  const { type, tagProperty } = profile.fields.items;
  const { description } = profile.fields.ui;
  const candidates = new Set<number>();
  for (const row of main.values()) {
    if (
      tables.uint(row, type) === 27 &&
      splitTags(tables.string(row, tagProperty)).includes("杂交花")
    )
      candidates.add(tables.id(row));
  }
  const displays = tables.byId(
    profile.roots.ui,
    (row) => tables.text(row, description),
    candidates,
  );
  return [...displays.values()].flatMap((display) => {
    const text = plainText(tables.text(display, description));
    const flower = text?.match(/^意外产生的(.+?)的花苗，/)?.[1];
    return flower ? [{ id: tables.id(display), display, flower }] : [];
  });
}

export function flowerStageReader(context: FlowerContext) {
  const { tables, main } = context;
  const links = tables.byId(profile.roots.plantStageLinks);
  const previous = groupBy(links.values(), (row) => tables.uint(row, 2));
  const seedlings = hybridSeedlings(context);
  const { name, type, tagArea, tagColor, tagProperty } = profile.fields.items;
  const { description } = profile.fields.ui;

  return (row: TableRow, harvestItemId: number) => {
    const id = tables.id(row);
    const budItemId = tables.uint(row, 3);
    const bud = links.get(budItemId);
    if (budItemId === null || !bud || tables.uint(bud, 2) !== id)
      throw new Error(`Inconsistent flower bud ${id}:${budItemId}`);
    const budSources = [fieldSource(row, [0, 3]), fieldSource(bud, [0, 2])];
    const direct = previous.get(budItemId) ?? [];
    if (direct.length > 1) throw new Error(`Ambiguous seedling links for bud ${budItemId}`);
    if (direct.length) {
      return {
        budItemId,
        budSources,
        seedlingItemId: tables.id(direct[0]),
        seedlingSources: [...budSources, fieldSource(direct[0], [0, 2])],
      };
    }

    // 杂交花苗的说明明确给出所属花朵。只核对归属，不据此构造种子或生长链。
    const stock = main.get(id);
    const flower = main.get(harvestItemId);
    const flowerName = plainText(tables.text(flower, name));
    const matches = seedlings.filter((seedling) => seedling.flower === flowerName);
    if (matches.length !== 1)
      throw new Error(
        `Expected one hybrid seedling for flower ${harvestItemId}, got ${matches.length}`,
      );
    const { id: seedlingItemId, display } = matches[0];
    const seedling = main.get(seedlingItemId);
    if (
      !stock ||
      !flower ||
      !flowerName ||
      !seedling ||
      !splitTags(tables.string(stock, tagProperty)).includes("杂交花") ||
      [tagArea, tagColor].some(
        (field) => tables.string(stock, field) !== tables.string(seedling, field),
      ) ||
      links.has(seedlingItemId)
    )
      throw new Error(`Unconfirmed hybrid seedling for flower ${harvestItemId}`);
    return {
      budItemId,
      budSources,
      seedlingItemId,
      seedlingSources: [
        fieldSource(row, [0, 1, 2]),
        fieldSource(stock, [0, tagArea, tagColor, tagProperty]),
        fieldSource(flower, [0, name]),
        textSource(tables, tables.uint(flower, name)!, flowerName),
        fieldSource(seedling, [0, type, tagArea, tagColor, tagProperty]),
        fieldSource(display, [0, description]),
        textSource(tables, tables.uint(display, description)!, `意外产生的${flowerName}的花苗，`),
      ],
    };
  };
}
