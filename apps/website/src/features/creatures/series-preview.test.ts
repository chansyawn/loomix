import { expect, test } from "vite-plus/test";
import { createCreatureSeriesPreview } from "./series-preview";

const aquatic = { value: "20", label: "水生生物" };
const river = { value: "37", label: "河鱼" };
const fish = { image: "river", classificationTags: [aquatic, river] };
const preview = createCreatureSeriesPreview([
  { id: 1, ...fish },
  { id: 2, ...fish, image: null },
  { id: 3, ...fish },
  { id: 4, image: "sea", classificationTags: [aquatic, { value: "38", label: "海鱼" }] },
  { id: 5, image: null, classificationTags: [{ ...river, value: "99" }] },
  { id: 6, image: null, classificationTags: [] },
]);

test("生物系列按全部成员的标签标识取最具体的共同分类", () => {
  expect(preview({ creatureIds: [1, 2] })).toEqual({ images: ["river", null], category: "河鱼" });
  expect(preview({ creatureIds: [1, 2, 3, 4] }).category).toBe("水生生物");
  expect(preview({ creatureIds: [1, 5] }).category).toBeUndefined();
});

test("子级与父级覆盖完全相同的成员时，优先展示父级名称", () => {
  const coast = { value: "21", label: "海岸生物" };
  const group = { value: "100", label: "赶海生物类别" };
  const coastal = createCreatureSeriesPreview([
    { id: 1, image: null, classificationTags: [coast, group, { value: "101", label: "蟹" }] },
    { id: 2, image: null, classificationTags: [coast, group, { value: "102", label: "贝" }] },
  ]);
  expect(coastal({ creatureIds: [1, 2] }).category).toBe("海岸生物");
});

test.each([null, [], [99, 1], [1, 99], [1, 6]].map((creatureIds) => ({ creatureIds })))(
  "成员或分类缺失时不从部分成员推断系列分类 $creatureIds",
  (series) => {
    expect(preview(series).category).toBeUndefined();
  },
);
