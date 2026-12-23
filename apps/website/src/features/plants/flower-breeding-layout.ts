import { orderFlowerBreedingRows } from "./flower-breeding-order";
import type { FlowerBreedingSeries } from "./model";

const regular = { cardWidth: 132, cardHeight: 100, referenceHeight: 44, gap: 20, stem: 24 };
const compact = { cardWidth: 84, cardHeight: 84, referenceHeight: 40, gap: 6, stem: 20 };
const horizontalPadding = 8;
const verticalPadding = 16;
const recipeGap = 10;
const junctionRadius = 10;
const linkGap = 6;
const referenceOffset = junctionRadius + 8 + linkGap;

type Point = { x: number; y: number };
type FlowerNode = { id: number; generation: number; centerX: number; y: number };
type Recipe = FlowerBreedingSeries["recipes"][number];
type Route = {
  parentIds: number[];
  referenceIds: number[];
};
type Branch = { id: number; routes: Route[] };

function flowerGenerations(orderedIds: number[], recipesByProduct: ReadonlyMap<number, Recipe[]>) {
  const generations = new Map<number, number>();
  const pending = new Set(orderedIds);
  while (pending.size) {
    const before = pending.size;
    for (const id of pending) {
      const parents = (recipesByProduct.get(id) ?? []).flatMap((recipe) => recipe.parentItemIds);
      if (parents.some((parent) => !generations.has(parent))) continue;
      generations.set(id, Math.max(-1, ...parents.map((parent) => generations.get(parent)!)) + 1);
      pending.delete(id);
    }
    if (before === pending.size) return new Map(orderedIds.map((id) => [id, 0]));
  }
  return generations;
}

function flowerSlot({ id, routes }: Branch, cardWidth: number, leftSide: boolean) {
  const referenceSpan = referenceOffset + cardWidth;
  const junctionXs: number[] = [];
  let end = 0;
  for (const { referenceIds } of routes) {
    const left = referenceIds.length === 2 || (referenceIds.length === 1 && leftSide);
    const right = referenceIds.length === 2 || (referenceIds.length === 1 && !leftSide);
    const junctionX = end + (left ? referenceSpan : junctionRadius);
    junctionXs.push(junctionX);
    end = junctionX + (right ? referenceSpan : junctionRadius) + recipeGap;
  }
  const center = junctionXs.length ? (junctionXs[0] + junctionXs.at(-1)!) / 2 : 0;
  const left = Math.min(0, center - cardWidth / 2);
  const right = Math.max(end - recipeGap, center + cardWidth / 2);
  return {
    id,
    routes,
    leftSide,
    width: right - left,
    center: center - left,
    junctionXs: junctionXs.map((x) => x - left),
  };
}

function measureRows(rows: readonly (readonly Branch[])[], size: typeof regular) {
  const slots = rows.map((row) =>
    row.map((branch, index) => flowerSlot(branch, size.cardWidth, index < (row.length - 1) / 2)),
  );
  const widths = slots.map((row) =>
    row.reduce((total, slot) => total + slot.width + size.gap, -size.gap),
  );
  return { slots, widths, width: Math.max(...widths), size };
}

function fitRows(rows: readonly (readonly Branch[])[], available: number) {
  for (const size of [regular, { ...compact, cardWidth: 100 }]) {
    const layout = measureRows(rows, size);
    if (layout.width + horizontalPadding * 2 <= available) return layout;
  }
  return measureRows(rows, compact);
}

function positionRow(
  row: ReturnType<typeof flowerSlot>[],
  nodes: ReadonlyMap<number, FlowerNode>,
  gap: number,
  free: number,
) {
  let left = horizontalPadding;
  const positions = row.map((slot) => {
    const parents = slot.routes.flatMap((route) =>
      route.parentIds.map((id) => nodes.get(id)!.centerX),
    );
    const offset = parents.length
      ? (Math.min(...parents) + Math.max(...parents)) / 2 - slot.center - left
      : free / 2;
    const position = { slot, left, offset };
    left += slot.width + gap;
    return position;
  });
  const overlap = positions.some(
    ({ offset }, index) => index > 0 && offset < positions[index - 1].offset,
  );
  const shared = positions.reduce((sum, { offset }) => sum + offset, 0) / positions.length;
  return positions.map(({ slot, left, offset }) => ({
    slot,
    x: left + Math.max(0, Math.min(free, overlap ? shared : offset)),
  }));
}

function curveDownTo(start: Point, end: Point) {
  const middleY = (start.y + end.y) / 2;
  return `C ${start.x} ${middleY} ${end.x} ${middleY} ${end.x} ${end.y}`;
}

export function flowerBreedingLayout(
  { members, recipes }: FlowerBreedingSeries,
  available = Infinity,
) {
  if (!recipes.length) return null;

  const recipesByProduct = new Map<number, Recipe[]>();
  const linkedIds = new Set<number>();
  for (const recipe of recipes) {
    const id = recipe.productItemId;
    recipesByProduct.set(id, [...(recipesByProduct.get(id) ?? []), recipe]);
    linkedIds.add(id);
    for (const parent of recipe.parentItemIds) linkedIds.add(parent);
  }
  const orderedIds = [...new Set(members.map(({ id }) => id).filter((id) => linkedIds.has(id)))];
  if (orderedIds.length !== linkedIds.size) return null;

  const generations = flowerGenerations(orderedIds, recipesByProduct);
  const generationCount = Math.max(...generations.values()) + 1;
  const rows: Branch[][] = Array.from({ length: generationCount }, () => []);
  for (const id of orderedIds) {
    const generation = generations.get(id)!;
    const routes = (recipesByProduct.get(id) ?? []).map(({ parentItemIds }) => {
      const parents = [...new Set(parentItemIds)];
      const parentIds = parents.filter((parentId) => generations.get(parentId) === generation - 1);
      const referenceIds = parents.filter((parentId) => !parentIds.includes(parentId));
      return { parentIds, referenceIds };
    });
    rows[generation].push({ id, routes });
  }

  const { slots, widths, width, size } = fitRows(orderFlowerBreedingRows(rows), available);
  const { cardWidth, cardHeight, referenceHeight, gap, stem } = size;
  const nodes = new Map<number, FlowerNode>();
  const links = [];
  let y = verticalPadding;
  for (const [generation, row] of slots.entries()) {
    const routes = row.flatMap((slot) => slot.routes);
    const clearance = routes.some(({ referenceIds }) => referenceIds.length)
      ? referenceHeight / 2 + 2
      : 0;
    const junctionY = y + stem + clearance;
    if (routes.length) y = junctionY + stem + clearance;

    for (const { slot, x } of positionRow(row, nodes, gap, width - widths[generation])) {
      const centerX = x + slot.center;
      nodes.set(slot.id, { id: slot.id, generation, centerX, y });
      for (const [index, { parentIds, referenceIds }] of slot.routes.entries()) {
        const junction = { x: x + slot.junctionXs[index], y: junctionY };
        const productX =
          centerX + (index - (slot.routes.length - 1) / 2) * Math.min(10, 20 / slot.routes.length);
        const references = referenceIds.map((id, referenceIndex) => {
          const before = referenceIds.length === 2 ? referenceIndex === 0 : slot.leftSide;
          return { id, edgeX: junction.x + (before ? -referenceOffset : referenceOffset) };
        });
        const inputs = parentIds.map((id) => {
          const source = nodes.get(id)!;
          const start = { x: source.centerX, y: source.y + cardHeight + linkGap };
          const end = { x: junction.x, y: junction.y - clearance };
          return {
            id,
            path: `M ${start.x} ${start.y} ${curveDownTo(start, end)} V ${junction.y}`,
          };
        });
        const outputStart = { x: junction.x, y: junction.y + clearance };
        links.push({
          productItemId: slot.id,
          junction,
          inputs,
          references,
          label: parentIds.length + referenceIds.length === 1 ? "×2" : "＋",
          referenceStem: references.length
            ? references
                .map(({ edgeX }) => {
                  const end = edgeX + (edgeX < junction.x ? linkGap : -linkGap);
                  return `M ${junction.x} ${junction.y} H ${end}`;
                })
                .join(" ")
            : null,
          outputPath: `M ${junction.x} ${junction.y} V ${outputStart.y} ${curveDownTo(outputStart, { x: productX, y: y - linkGap })}`,
        });
      }
    }
    y += cardHeight;
  }

  return {
    width: width + 2 * horizontalPadding,
    height: y + verticalPadding,
    cardWidth,
    cardHeight,
    referenceHeight,
    small: size !== regular,
    nodes: [...nodes.values()],
    links,
  };
}

export type BreedingLayout = NonNullable<ReturnType<typeof flowerBreedingLayout>>;
