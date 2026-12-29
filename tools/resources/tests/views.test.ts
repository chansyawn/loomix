import {
  decodeView,
  isDetailViewPath,
  isViewPath,
  OMNIDEX_SHARD_BYTES,
  parseOmnidexShard,
  viewFile,
  websiteViewPaths,
  websiteViewLocales,
  WebsiteResourceManifestSchema,
  WEBSITE_RESOURCE_FORMAT_VERSION,
  type WebsiteResources,
} from "@loomix/schema/website-resources";
import { expect, test } from "vite-plus/test";
import { material } from "../../../packages/schema/tests/fixture.ts";
import { sha256 } from "../src/files.ts";
import { createViewVerifier, verifyViewInventory } from "../src/views.ts";
import { emptyWebsiteResources } from "./fixture.ts";

const detailPath = "zh-CN/omnidex/details/1.json";
const inventory = Buffer.from("[]");
const viewHeader = { locale: "zh-CN", formatVersion: WEBSITE_RESOURCE_FORMAT_VERSION, images: [] };

test("详情按功能归档，只接受已登记的类别和正整数 ID", () => {
  for (const feature of ["omnidex", "neighbors", "islets", "vignettes"]) {
    expect(isDetailViewPath(`${feature}/details/1`)).toBe(true);
    expect(isViewPath(`${feature}/details/01`)).toBe(false);
    expect(isViewPath(`${feature}/details/9007199254740992`)).toBe(false);
  }
  for (const view of ["omnidex/index", "clothing/appearances", "fertilizer/index"]) {
    expect(isViewPath(view)).toBe(true);
    expect(isDetailViewPath(view)).toBe(false);
  }
  for (const view of ["lists/catalog", "details/catalog/1", "starsea/details/1", "tools/flowers"])
    expect(isViewPath(view)).toBe(false);
});

function detail(id: number, name = "材料") {
  const record = { id, name };
  return {
    viewPath: `omnidex/details/${id}`,
    data: {
      id,
      entry: { ...record, category: "miscellaneous" },
      model: {
        category: "miscellaneous",
        detail: {},
        memberRelations: { groups: [], counterparts: [], sourceSeeds: [] },
      },
      overview: { memberships: [], otherTags: [], ingredientTags: [] },
    },
  };
}

function shard(entries: unknown[], formatVersion = WEBSITE_RESOURCE_FORMAT_VERSION) {
  return Buffer.from(JSON.stringify({ ...viewHeader, formatVersion, entries }));
}

function detailBytes(id: number, formatVersion = WEBSITE_RESOURCE_FORMAT_VERSION) {
  return shard([{ ...detail(id), viewPath: "omnidex/details/1" }], formatVersion);
}

test("家具列表的区域负荷允许零值和空值，拒绝负数、非整数和字段缺失", () => {
  const decode = (areaLoad: unknown) => {
    const document = {
      ...viewHeader,
      viewPath: "furniture/index",
      data: { items: [{ id: 1, name: "椅子", areaLoad }], sets: [] },
    };
    return decodeView(document, "zh-CN", "furniture/index");
  };
  for (const value of [0, null, 225]) expect(() => decode(value)).not.toThrow();
  for (const value of [-1, 0.5, undefined]) expect(() => decode(value)).toThrow("areaLoad");
});

test("详情按可见分组检查标签，拒绝旧结构、重复身份和不能区分的名称", () => {
  const record = detail(1);
  const decode = (overview: unknown) => {
    const entries = [{ ...record, data: { ...record.data, overview } }];
    return parseOmnidexShard({ ...viewHeader, entries }, "zh-CN", 1).decode(1);
  };
  const other = { id: 3, name: "鲜花", filterable: true };
  const ingredient = { id: 3, name: "鲜花", group: "ingredientCategories" };
  const overview = { otherTags: [other], ingredientTags: [ingredient], memberships: [] };
  expect(() => decode(overview)).not.toThrow();
  expect(() => decode({ memberships: [], filterTags: [other] })).toThrow("otherTags");
  expect(() => decode({ ...overview, otherTags: [other, { ...other, id: 4 }] })).toThrow(
    "其他标签",
  );
  expect(() =>
    decode({ ...overview, ingredientTags: [ingredient, { ...ingredient, name: "花" }] }),
  ).toThrow("食材标签");
});

test("详情有区域负荷时必须提供基础值，默认上限可省略且须为正整数", () => {
  const record = detail(1);
  const decode = (areaLoad: unknown) => {
    const entries = [{ ...record, data: { ...record.data, areaLoad } }];
    return parseOmnidexShard({ ...viewHeader, entries }, "zh-CN", 1).decode(1);
  };
  expect(() => decode({ value: 0 })).not.toThrow();
  expect(() => decode({ value: 225, defaultLimit: 10000 })).not.toThrow();
  for (const load of [
    {},
    { value: null },
    { value: -1 },
    { value: 225, defaultLimit: 0 },
    { value: 225, defaultLimit: 1.5 },
  ]) {
    expect(() => decode(load)).toThrow("areaLoad");
  }
});

function fixture(detail: Buffer) {
  const { dataset, imageIndex } = emptyWebsiteResources();
  dataset.catalog.items.push(material(1));
  const language = {
    dataset: { bytes: inventory.length, sha256: sha256(inventory) },
    searchIndex: { bytes: inventory.length, sha256: sha256(inventory) },
  };
  const files = websiteViewLocales.flatMap((locale) =>
    websiteViewPaths(dataset).map((kind) => {
      const path = viewFile(locale, kind);
      const bytes = path === detailPath ? detail : Buffer.from("{}");
      return { path, bytes: bytes.length, sha256: sha256(bytes) };
    }),
  );
  const views: WebsiteResources["manifest"]["views"] = {
    files,
    imageInventory: { bytes: inventory.length, sha256: sha256(inventory) },
    videoInventory: { bytes: inventory.length, sha256: sha256(inventory) },
  };
  const resources: WebsiteResources = {
    dataset,
    imageIndex,
    videoInventory: [],
    searchIndex: [],
    manifest: {
      ...dataset.context,
      locale: "zh-CN",
      formatVersion: WEBSITE_RESOURCE_FORMAT_VERSION,
      source: dataset.source,
      imageIndex: views.imageInventory,
      languages: WebsiteResourceManifestSchema.shape.languages.parse(
        Object.fromEntries(websiteViewLocales.map((locale) => [locale, language])),
      ),
      views,
    },
  };
  return { resources, views, file: files.find(({ path }) => path === detailPath)! };
}

test("清单必须声明每个可访问详情", () => {
  const { resources, views } = fixture(detailBytes(1));
  expect(() => verifyViewInventory(resources)).not.toThrow();
  views.files = views.files.filter(({ path }) => path !== detailPath);
  expect(() => verifyViewInventory(resources)).toThrow(`缺少网站资料文档：${detailPath}`);
});

test("分片起始 ID 必须对应可访问的万象收藏详情", () => {
  const { resources, views, file } = fixture(detailBytes(1));
  resources.dataset.catalog.items.push(material(10));
  const path = "zh-CN/omnidex/details/9.json";
  views.files.push({ ...file, path });
  expect(() => verifyViewInventory(resources)).toThrow(`多余或重复的网站资料文档：${path}`);
});

test("逐片核对所有预期条目，允许不同语言选用各自的起始 ID", () => {
  const bytes = shard([detail(1), detail(10)]);
  const { resources, views, file } = fixture(bytes);
  resources.dataset.catalog.items.push(material(10), material(20));
  const next = "zh-CN/omnidex/details/20.json";
  views.files.push({ ...file, path: next });
  const shards = verifyViewInventory(resources);
  expect(shards.get(detailPath)).toEqual([1, 10]);
  expect(shards.get(next)).toEqual([20]);
  expect(shards.get("ja/omnidex/details/1.json")).toEqual([1, 10, 20]);
  expect(() => createViewVerifier(resources, inventory).verify(file, bytes)).not.toThrow();
});

test.each([[1], [1, 11], [1, 10, 20]].map((ids) => ({ ids })))(
  "拒绝漏项、错误 ID 或越过下一分片的条目 $ids",
  ({ ids }) => {
    const bytes = shard(ids.map((id) => detail(id)));
    const { resources, views, file } = fixture(bytes);
    resources.dataset.catalog.items.push(material(10), material(20));
    views.files.push({ ...file, path: "zh-CN/omnidex/details/20.json" });
    expect(() => createViewVerifier(resources, inventory).verify(file, bytes)).toThrow(
      "分片的条目范围不符",
    );
  },
);

test("校验非首条详情的正文与图片引用", () => {
  const second = detail(10);
  const bytes = shard([
    detail(1),
    {
      ...second,
      data: { ...second.data, icon: { $image: 0 } },
    },
  ]);
  const { resources, file } = fixture(bytes);
  resources.dataset.catalog.items.push(material(10));
  expect(() => createViewVerifier(resources, inventory).verify(file, bytes)).toThrow(
    "网站资料的图片引用无效",
  );
});

test("礼盒奖励、物品来源和创想卡来源都需要大于 0 且不超过 1 的概率", () => {
  const entry = detail(1);
  const box = { id: 2, name: "礼盒" };
  const reward = { id: 3, name: "木材", quantity: 2 };
  for (const fields of [
    { itemRelations: { giftBox: { rewards: [reward], sources: [] } } },
    { itemRelations: { sourceGiftBoxes: [{ ...box, probability: 25 }] } },
    { cardDetails: { 4: { sourceGiftBoxes: [{ ...box, probability: 0 }] } } },
  ]) {
    const bytes = shard([{ ...entry, data: { ...entry.data, ...fields } }]);
    const { resources, file } = fixture(bytes);
    expect(() => createViewVerifier(resources, inventory).verify(file, bytes)).toThrow(
      "probability",
    );
  }
});

test("只累加同一礼盒的直接奖励概率，反向来源分盒计算", () => {
  const entry = detail(1);
  const sourceGiftBoxes = [
    { id: 2, name: "甲", probability: 0.75 },
    { id: 3, name: "乙", probability: 0.5 },
  ];
  const verify = (chance: number) => {
    const rewards = [{ id: 4, name: "木材", quantity: 1, probability: chance }];
    const bytes = shard([
      {
        ...entry,
        data: {
          ...entry.data,
          itemRelations: { giftBox: { rewards, sources: [] }, sourceGiftBoxes },
        },
      },
    ]);
    const { resources, file } = fixture(bytes);
    createViewVerifier(resources, inventory).verify(file, bytes);
  };
  expect(() => verify(1)).not.toThrow();
  expect(() => verify(0.5)).toThrow("直接奖励概率之和");
});

test("只允许单条详情独占超出目标大小的分片", () => {
  const large = detail(1, "a".repeat(OMNIDEX_SHARD_BYTES));
  const single = shard([large]);
  const valid = fixture(single);
  expect(() =>
    createViewVerifier(valid.resources, inventory).verify(valid.file, single),
  ).not.toThrow();
  const multiple = shard([large, detail(10)]);
  const invalid = fixture(multiple);
  invalid.resources.dataset.catalog.items.push(material(10));
  expect(() =>
    createViewVerifier(invalid.resources, inventory).verify(invalid.file, multiple),
  ).toThrow("万象收藏分片超过大小限制");
});

test.each([
  WEBSITE_RESOURCE_FORMAT_VERSION - 2,
  WEBSITE_RESOURCE_FORMAT_VERSION - 1,
  WEBSITE_RESOURCE_FORMAT_VERSION + 1,
])("拒绝格式为 f%s 的详情文档，即使文件哈希正确", (formatVersion) => {
  const bytes = detailBytes(1, formatVersion);
  const { resources, file } = fixture(bytes);
  expect(() => createViewVerifier(resources, inventory).verify(file, bytes)).toThrow(
    "formatVersion",
  );
});

test("字节长度相同的详情内容仍须通过哈希校验", () => {
  const original = detailBytes(1);
  const changed = detailBytes(2);
  const { resources, file } = fixture(original);
  const verifier = createViewVerifier(resources, inventory);
  expect(changed.length).toBe(original.length);
  expect(() => verifier.verify(file, original)).not.toThrow();
  expect(() => verifier.verify(file, changed)).toThrow("网站资料文档校验失败");
});

test("详情正文 ID 必须与路径一致，即使哈希正确", () => {
  const wrong = detailBytes(2);
  const { resources, file } = fixture(wrong);
  const verifier = createViewVerifier(resources, inventory);
  expect(() => verifier.verify(file, wrong)).toThrow("网站详情的条目 ID 不符");
});

test("日语详情不能使用其他语言的文档，即使哈希正确", () => {
  const bytes = detailBytes(1);
  const { resources, file } = fixture(bytes);
  const wrongLocale = { ...file, path: "ja/omnidex/details/1.json" };
  expect(() => createViewVerifier(resources, inventory).verify(wrongLocale, bytes)).toThrow(
    "网站资料的路径或语言不符",
  );
});
