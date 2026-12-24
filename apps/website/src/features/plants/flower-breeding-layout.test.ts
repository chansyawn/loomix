import { expect, test } from "vite-plus/test";
import { flowerBreedingLayout } from "./flower-breeding-layout";
import type { FlowerBreedingSeries } from "./model";

const series: FlowerBreedingSeries = {
  id: 10,
  name: "系列",
  members: [1, 2, 3, 4, 5].map((id) => ({ id, name: `花 ${id}`, image: null, rarity: null })),
  recipes: [
    { parentItemIds: [1, 2], productItemId: 3 },
    { parentItemIds: [1, 1], productItemId: 3 },
    { parentItemIds: [2, 3], productItemId: 4 },
    { parentItemIds: [1, 2], productItemId: 4 },
  ],
};

test("花卉按世代从上往下排列，跨代亲本显示在加号侧边", () => {
  const layout = flowerBreedingLayout(series)!;
  expect(flowerBreedingLayout(series)).toEqual(layout);
  expect(layout.nodes.map(({ id, generation }) => [id, generation])).toEqual([
    [2, 0],
    [1, 0],
    [3, 1],
    [4, 2],
  ]);
  expect(
    layout.links.map(({ productItemId, label, inputs, references }) => ({
      productItemId,
      label,
      inputs: inputs.map(({ id }) => id),
      references: references.map(({ id }) => id),
    })),
  ).toEqual([
    { productItemId: 3, label: "＋", inputs: [1, 2], references: [] },
    { productItemId: 3, label: "×2", inputs: [1], references: [] },
    { productItemId: 4, label: "＋", inputs: [3], references: [2] },
    { productItemId: 4, label: "＋", inputs: [], references: [1, 2] },
  ]);
  expect(new Set(layout.links.map(({ outputPath }) => outputPath)).size).toBe(
    series.recipes.length,
  );
  for (const {
    productItemId,
    inputs,
    junction,
    references,
    referenceStem,
    outputPath,
  } of layout.links) {
    const target = layout.nodes.find(({ id }) => id === productItemId)!;
    expect(junction.y).toBeLessThan(target.y);
    const linkGap = target.y - Number(outputPath.split(" ").at(-1));
    expect(linkGap).toBeGreaterThan(4);
    expect(linkGap).toBeLessThan(target.y - junction.y);
    for (const { id, path } of inputs) {
      const parent = layout.nodes.find((node) => node.id === id)!;
      expect(parent.generation + 1).toBe(target.generation);
      expect(parent.y + layout.cardHeight).toBeLessThan(junction.y);
      expect(path).toMatch(
        new RegExp(
          `^M ${parent.centerX} ${parent.y + layout.cardHeight + linkGap} C .* ${junction.x} [\\d.]+ V ${junction.y}$`,
        ),
      );
    }
    if (references.length === 2) {
      expect(references[0].edgeX).toBeLessThan(junction.x);
      expect(references[1].edgeX).toBeGreaterThan(junction.x);
    }
    const stems = referenceStem?.split(" M ") ?? [];
    expect(stems).toHaveLength(references.length);
    for (const [index, { edgeX }] of references.entries()) {
      const end = Number(stems[index].split(" ").at(-1));
      expect(Math.abs(end - edgeX)).toBe(linkGap);
      expect(Math.abs(end - junction.x)).toBeLessThan(Math.abs(edgeX - junction.x));
    }
  }
});

test("共同亲本居中，避免百子莲两条配方的连线交叉", () => {
  const layout = flowerBreedingLayout({
    id: 95112,
    name: "百子莲",
    members: [52046, 52049, 52052, 56231, 56232, 56233, 56234].map((id) => ({
      id,
      name: String(id),
      image: null,
      rarity: null,
    })),
    recipes: [
      { parentItemIds: [52046, 52052], productItemId: 56231 },
      { parentItemIds: [52049, 52052], productItemId: 56232 },
      { parentItemIds: [52052, 56231], productItemId: 56233 },
      { parentItemIds: [52049, 56232], productItemId: 56234 },
    ],
  })!;
  expect(layout.nodes.map(({ id }) => id)).toEqual([
    52046, 52052, 52049, 56231, 56232, 56233, 56234,
  ]);
  const [left, right] = layout.links.slice(-2);
  expect(left.references[0].edgeX).toBeLessThan(left.junction.x);
  expect(right.references[0].edgeX).toBeGreaterThan(right.junction.x);
});

test("单条跨代配方把亲本小图放在能让主线竖直的一侧，两侧都合适时优先放右边", () => {
  for (const [first, second] of [
    [1, 1],
    [2, 2],
    [1, 2],
  ] as const) {
    const reference = first === 1 ? 2 : 1;
    const layout = flowerBreedingLayout({
      ...series,
      recipes: [
        { parentItemIds: [first, second], productItemId: 3 },
        { parentItemIds: [reference, 3], productItemId: 4 },
      ],
    })!;
    const parent = layout.nodes.find(({ id }) => id === 3)!;
    const product = layout.nodes.find(({ id }) => id === 4)!;
    const { junction, references } = layout.links.at(-1)!;
    expect(junction.x).toBe(parent.centerX);
    expect(product.centerX).toBe(parent.centerX);
    expect(references[0].edgeX < junction.x).toBe(first === 2);
  }
});

test("两支独立配方分别对齐各自亲本", () => {
  const layout = flowerBreedingLayout({
    ...series,
    recipes: [
      { parentItemIds: [1, 2], productItemId: 4 },
      { parentItemIds: [3, 3], productItemId: 5 },
    ],
  })!;
  const [first, second, third, hybrid, repeated] = layout.nodes;
  expect(hybrid.centerX).toBe((first.centerX + second.centerX) / 2);
  expect(repeated.centerX).toBe(third.centerX);
});

test("筛选到单条同色杂交路线时，节点和连接点共用图谱中线", () => {
  const layout = flowerBreedingLayout({
    ...series,
    recipes: [
      { parentItemIds: [1, 1], productItemId: 3 },
      { parentItemIds: [3, 3], productItemId: 4 },
    ],
  })!;
  expect(layout.nodes.map(({ id }) => id)).toEqual([1, 3, 4]);
  for (const node of layout.nodes) expect(node.centerX).toBe(layout.width / 2);
  for (const link of layout.links) expect(link.junction.x).toBe(layout.width / 2);
});

test("两条分支共用上一代亲本时，在亲本两侧均衡排布", () => {
  const layout = flowerBreedingLayout({
    ...series,
    members: [
      ...series.members,
      ...[6, 7].map((id) => ({ ...series.members[0], id, name: `花 ${id}` })),
    ],
    recipes: [
      { parentItemIds: [1, 2], productItemId: 4 },
      { parentItemIds: [2, 3], productItemId: 5 },
      { parentItemIds: [4, 4], productItemId: 6 },
      { parentItemIds: [4, 3], productItemId: 7 },
    ],
  })!;
  const parent = layout.nodes.find(({ id }) => id === 4)!;
  const [first, second] = layout.nodes.slice(-2);
  expect(parent.centerX).toBe((first.centerX + second.centerX) / 2);
});

test("联合调整多代顺序，避免只交换一代时无法消除的交叉", () => {
  const layout = flowerBreedingLayout({
    ...series,
    members: [1, 2, 3, 4, 5, 6, 7, 8].map((id) => ({
      id,
      name: String(id),
      image: null,
      rarity: null,
    })),
    recipes: [
      { parentItemIds: [1, 1], productItemId: 4 },
      { parentItemIds: [2, 2], productItemId: 5 },
      { parentItemIds: [3, 3], productItemId: 6 },
      { parentItemIds: [4, 6], productItemId: 7 },
      { parentItemIds: [5, 6], productItemId: 8 },
    ],
  })!;
  expect(layout.nodes.map(({ id }) => id)).toEqual([1, 3, 2, 4, 6, 5, 7, 8]);
});

test("超过四张卡片的一代仍通过相邻换位减少交叉", () => {
  const input: FlowerBreedingSeries = {
    ...series,
    members: [1, 2, 3, 4, 5, 6, 7, 8].map((id) => ({
      id,
      name: String(id),
      image: null,
      rarity: null,
    })),
    recipes: [
      { parentItemIds: [1, 3], productItemId: 6 },
      { parentItemIds: [2, 3], productItemId: 7 },
      { parentItemIds: [4, 5], productItemId: 8 },
    ],
  };
  const layout = flowerBreedingLayout(input)!;
  expect(layout.nodes.map(({ id }) => id)).toEqual([1, 3, 2, 4, 5, 6, 7, 8]);
  expect(flowerBreedingLayout(input)).toEqual(layout);
});

test("标签与花卉节点互不遮挡，共享产物的配方各自占据空间", () => {
  const layout = flowerBreedingLayout(series)!;
  const rectangles = [
    ...layout.nodes.map(({ centerX, y }) => ({
      x: centerX - layout.cardWidth / 2,
      y,
      width: layout.cardWidth,
      height: layout.cardHeight,
    })),
    ...layout.links.flatMap(({ junction, references }) =>
      references.map(({ edgeX }) => ({
        x: edgeX < junction.x ? edgeX - layout.referenceWidth : edgeX,
        y: junction.y - layout.referenceHeight / 2,
        width: layout.referenceWidth,
        height: layout.referenceHeight,
      })),
    ),
  ];
  for (const [index, box] of rectangles.entries()) {
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(layout.width);
    expect(box.y + box.height).toBeLessThanOrEqual(layout.height);
    for (const other of rectangles.slice(index + 1)) {
      expect(
        box.x + box.width <= other.x ||
          other.x + other.width <= box.x ||
          box.y + box.height <= other.y ||
          other.y + other.height <= box.y,
      ).toBe(true);
    }
  }
});

test("多条配方的连线落在产物卡片内", () => {
  const layout = flowerBreedingLayout({
    ...series,
    recipes: [
      ...series.recipes,
      { parentItemIds: [1, 3], productItemId: 4 },
      { parentItemIds: [2, 2], productItemId: 4 },
    ],
  })!;
  const product = layout.nodes.find(({ id }) => id === 4)!;
  const ports = layout.links
    .filter(({ productItemId }) => productItemId === product.id)
    .map(({ outputPath }) => Number(outputPath.split(" ").at(-2)));
  expect(new Set(ports).size).toBe(4);
  for (const port of ports) {
    expect(Math.abs(port - product.centerX)).toBeLessThan(10);
  }
});

test("存在循环时用亲本标签保留每条配方", () => {
  const recipes: FlowerBreedingSeries["recipes"] = [
    ...series.recipes,
    { parentItemIds: [4, 4], productItemId: 1 },
  ];
  const layout = flowerBreedingLayout({ ...series, recipes })!;
  expect(layout.links).toHaveLength(recipes.length);
  expect(layout.links.every(({ inputs }) => inputs.length === 0)).toBe(true);
  expect(layout.links.find(({ productItemId }) => productItemId === 1)).toMatchObject({
    references: [{ id: 4 }],
    label: "×2",
  });
});
