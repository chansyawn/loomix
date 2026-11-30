import { expect, test } from "vite-plus/test";
import { buildSearchIndex } from "../src/website-resources/search-index.ts";
import { datasetFixture, material, neighbor, vignette } from "./fixture.ts";

test("领域记录共用数字 ID，保留昵称与本地化名称，排除无落点引用", () => {
  const dataset = datasetFixture();
  const person = neighbor(1);
  person.profile.nickname = "阿蛮";
  person.profile.englishName = "Manna";
  dataset.neighbors.neighbors.push(person);
  dataset.catalog.items.push(material(1), {
    kind: "reference",
    id: 2,
    name: "引用",
    description: null,
    image: null,
  });
  dataset.vignettes.templates.push(vignette(1));
  const records = buildSearchIndex(dataset);
  expect(records.map(({ kind, id }) => [kind, id])).toEqual([
    ["item", 1],
    ["neighbor", 1],
    ["vignette", 1],
  ]);
  expect(records[1]?.aliases).toEqual(["阿蛮", "Manna"]);
  expect(records[0]).toMatchObject({ itemKind: "material" });
  dataset.context.locale = "en-US";
  expect(buildSearchIndex(dataset).at(-1)).toMatchObject({
    name: "Breezy Flowerbed",
    aliases: ["微风花丛地"],
  });
});
