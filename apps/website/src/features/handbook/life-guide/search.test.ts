import { expect, test } from "vite-plus/test";
import type { GuideView } from "@loomix/schema/website-resources";
import { resolveGuideLinks, instructionTopics, guidePages } from "../guide-pages";
import { duplicateTitleExcerpts } from "./page-text";
import { guideSearchSchema, resolveGuide, type GuideSection } from "./search";

function content(title: string, text: string, video: GuideSection["video"] = null) {
  return { title, body: [{ text }], image: null, video };
}

const icon = `assets/${"a".repeat(64)}.webp`;
const keyboardVideo = {
  file: `assets/${"b".repeat(64)}.mp4`,
  poster: `assets/${"c".repeat(64)}.webp`,
  width: 984,
  height: 544,
  durationMs: 5000,
};
const touchVideo = {
  ...keyboardVideo,
  file: `assets/${"d".repeat(64)}.mp4`,
  poster: `assets/${"e".repeat(64)}.webp`,
};
const data: GuideView = {
  introductions: [],
  categories: [
    { id: 1, name: "基础功能", icon },
    { id: 2, name: "生态玩法", icon },
  ],
  pages: [
    {
      id: 1,
      categoryId: 1,
      groupId: 1,
      page: 1,
      keyboard: content("如何移动？", "前往水边钓鱼"),
      touch: null,
    },
    {
      id: 36,
      categoryId: 2,
      groupId: 1,
      page: 1,
      keyboard: content("如何钓鱼？", "装备钓竿\n面向水面", keyboardVideo),
      touch: null,
    },
    {
      id: 37,
      categoryId: 2,
      groupId: 1,
      page: 2,
      keyboard: {
        ...content("如何钓鱼？", "", keyboardVideo),
        body: [{ text: "按住" }, { key: true, text: "F" }, { text: "拉扯鱼线" }],
      },
      touch: content("怎样收竿？", "长按按钮拉扯鱼线", touchVideo),
    },
    {
      id: 41,
      categoryId: 2,
      groupId: 3,
      page: 1,
      keyboard: content("如何捕虫？", "装备捕虫网"),
      touch: null,
    },
  ],
};

test("按关联顺序定位分页并去重，触屏目录取对应的标题、封面与视频", () => {
  const fishing = data.pages[1]!;
  const reeling = data.pages[2]!;
  expect(resolveGuideLinks([reeling, fishing, reeling], data, "touch")).toEqual([
    { id: 37, ...reeling.touch },
    { id: 36, ...fishing.keyboard },
  ]);
  expect(resolveGuideLinks([reeling], data, "keyboard")).toEqual([{ id: 37, ...reeling.keyboard }]);
  expect(resolveGuideLinks([{ ...fishing, page: 2 }], data, "touch")).toEqual([]);
  expect(resolveGuideLinks([], data, "keyboard")).toEqual([]);
});

test("仅给当前目录下重名的指南附上对应设备的首行说明", () => {
  const targets = data.pages.slice(1);
  const keyboard = resolveGuideLinks(targets, data, "keyboard");
  expect([...duplicateTitleExcerpts(keyboard)]).toEqual([
    [36, "装备钓竿"],
    [37, "按住F拉扯鱼线"],
  ]);
  expect(duplicateTitleExcerpts(resolveGuideLinks(targets, data, "touch")).size).toBe(0);
  expect(duplicateTitleExcerpts(keyboard.slice(1)).size).toBe(0);
});

test("目录遵循篇目顺序，按分类区分相同组号，上次阅读位置仅对当前列表生效", () => {
  const defaults = guideSearchSchema.parse({});
  const model = resolveGuide(data, defaults, "keyboard", { bookmark: 41 });
  expect(model.groups.map((group) => group.results.map((result) => result.target.id))).toEqual([
    [1],
    [36, 41],
  ]);
  expect(model.page).toBe(1);
  expect(model.reading).toBe(false);
  expect(model.article?.switchable).toBe(false);
  expect(resolveGuide(data, { ...defaults, category: 2 }, "keyboard", { bookmark: 41 }).page).toBe(
    41,
  );
});

test("窄屏默认收起目录，分类链接只展开指定组，返回目录时恢复点选的篇目", () => {
  const search = guideSearchSchema.parse({});
  const initial = resolveGuide(data, search, "touch", { compact: true });
  expect(initial.category).toBeUndefined();
  expect(initial.article).toBeUndefined();
  const category = resolveGuide(data, { ...search, category: 2 }, "touch", { compact: true });
  expect(category.category?.id).toBe(2);
  expect(category.article).toBeUndefined();
  const back = resolveGuide(data, { ...search, category: 1 }, "touch", {
    compact: true,
    bookmark: 41,
  });
  expect(back).toMatchObject({ category: { id: 2 }, page: 41, reading: false });
  const results = resolveGuide(data, { ...search, q: "收竿" }, "touch", {
    compact: true,
    bookmark: 37,
  });
  expect(results).toMatchObject({ category: { id: 2 }, page: 37, reading: false });
});

test("窄屏目录搜索时保留直达分页，即使搜索没有命中当前篇目", () => {
  const search = guideSearchSchema.parse({ category: 1, page: 37 });
  for (const q of ["移动", "无匹配", ""]) {
    const model = resolveGuide(data, { ...search, q }, "touch", { compact: true, bookmark: 1 });
    expect(model).toMatchObject({ category: { id: 2 }, page: 37, reading: true });
  }
});

test("匹配标题优先于正文，同篇仅返回一次，按键和文字可连续搜索", () => {
  const query = guideSearchSchema.parse({ q: "钓鱼" });
  expect(resolveGuide(data, query, "keyboard").results?.map(({ target }) => target.id)).toEqual([
    36, 1,
  ]);
  const model = resolveGuide(data, { ...query, q: " Ｆ拉扯鱼线 " }, "keyboard");
  expect(model.results).toMatchObject([{ target: { id: 37 }, excerpt: "按住F拉扯鱼线" }]);
  expect(model.page).toBe(37);
  expect(model.article?.switchable).toBe(true);
  expect(resolveGuide(data, { ...query, q: "钓鱼" }, "keyboard", { bookmark: 1 }).page).toBe(1);
  expect(resolveGuide(data, { ...query, q: "diao yu" }, "keyboard").page).toBe(36);
});

test("正文摘要按原文词界截取，保留泰语附标和规范化前的德语拼写", () => {
  const page = data.pages[0]!;
  function excerpt(text: string, q: string) {
    const guide = { ...data, pages: [{ ...page, keyboard: content("操作说明", text) }] };
    return resolveGuide(guide, guideSearchSchema.parse({ q }), "keyboard").results?.[0]?.excerpt;
  }
  const thai = excerpt("2. เวลาเริ่มต้นของแสงอาทิตย์บนดาว ในแต่ละฤดูกาลจะแตกต่างกันไป", "ฤดู");
  expect(thai).toContain("ฤดูกาล");
  expect(thai).not.toMatch(/^…\p{Mark}/u);
  expect(excerpt("Die Straße führt zum großen Markt.", "grossen")).toBe(
    "…Straße führt zum großen Markt.",
  );
});

test("分页按操作方式选择演示视频，缺少触屏变体时沿用键鼠内容", () => {
  const search = guideSearchSchema.parse({ page: 37 });
  const touch = resolveGuide(data, search, "touch");
  expect(touch.article?.pages.map((page) => page.video)).toEqual([keyboardVideo, touchVideo]);
  const keyboard = resolveGuide(data, search, "keyboard");
  expect(keyboard.article?.pages.map((page) => page.video)).toEqual([keyboardVideo, keyboardVideo]);
});

test("切换设备后使用对应分页的标题和正文，直达页优先于筛选条件", () => {
  const search = guideSearchSchema.parse({ q: "收竿", category: 1 });
  expect(resolveGuide(data, search, "keyboard")).toMatchObject({ page: 37, input: "touch" });
  const model = resolveGuide(data, { ...search, page: 37 }, "touch");
  expect(model).toMatchObject({ page: 37, category: { id: 2 }, reading: true });
  expect(model.results?.[0]?.target.title).toBe("怎样收竿？");
  expect(model.article?.pages.map((page) => page.title)).toEqual(["如何钓鱼？", "怎样收竿？"]);
  expect(resolveGuide(data, { ...search, page: 37 }, "keyboard").page).toBe(37);
});

test("手册搜索同时覆盖两套操作说明，同篇去重并指向命中的设备与分页", () => {
  const find = (q: string) => resolveGuide(data, guideSearchSchema.parse({ q }), "keyboard");
  expect(find("拉扯鱼线").results).toHaveLength(1);
  expect(find("长按按钮")).toMatchObject({
    page: 37,
    input: "touch",
    results: [{ target: { id: 37 }, input: "touch" }],
  });
});

test("无效参数与已移除分页安全回退，空查询恢复目录", () => {
  expect(guideSearchSchema.parse({ page: 0, category: -1, input: "unknown", q: {} })).toEqual({
    page: null,
    category: null,
    input: null,
    q: "",
  });
  const search = guideSearchSchema.parse({ page: 999, category: 2, q: "   " });
  expect(resolveGuide(data, search, "touch")).toMatchObject({
    reading: false,
    results: null,
    page: 36,
  });
  expect(resolveGuide(data, { ...search, q: "无匹配" }, "touch").article).toBeUndefined();
});

test("发型染色和兑换按同一主题阅读，独立指南与就地说明共享正文和设备选择", () => {
  const guide: GuideView = {
    ...data,
    categories: [...data.categories, { id: 3, name: "生活玩法", icon }],
    introductions: [
      {
        id: 31,
        title: "发型染色",
        sections: [
          {
            id: 1329233380,
            title: "如何进行发型染色？",
            body: [{ text: "按下染色键" }],
            touch: [{ text: "点按染色按钮" }],
          },
        ],
      },
      {
        id: 55,
        title: "发型染色",
        sections: [
          {
            id: 2551529165,
            title: "如何兑换魔发泡泡？",
            body: [{ text: "兑换道具" }],
            touch: null,
          },
        ],
      },
    ],
  };
  const model = resolveGuide(guide, guideSearchSchema.parse({ q: "兑换魔发泡泡" }), "touch");
  expect(model.page).toBe(2551529165);
  expect(model.article?.pages.map(({ id }) => id)).toEqual([1329233380, 2551529165]);
  const topics = instructionTopics([guidePages.hairDye, guidePages.hairDye], guide, "touch");
  expect(topics).toHaveLength(1);
  expect(topics[0]?.pages).toEqual(model.article?.pages);
  expect(topics[0]?.pages[0]?.body).toEqual([{ text: "点按染色按钮" }]);
});

test("整篇说明保留同名后续步骤，指定分页只读相应操作", () => {
  const [, start, next] = data.pages;
  const single = instructionTopics([next], data, "keyboard");
  expect(single[0]?.pages.map(({ id }) => id)).toEqual([37]);
  const whole = instructionTopics([{ ...start, article: true }, next], data, "keyboard");
  expect(whole.map((topic) => topic.pages.map(({ id }) => id))).toEqual([[36, 37]]);
});

test("同一弹窗按主题分篇，搜索星蓝图容量时定位原教学，小栖地就地说明只读布景步骤", () => {
  const guide: GuideView = {
    categories: [{ id: 7, name: "装修建设", icon }],
    pages: [
      {
        id: 97,
        categoryId: 7,
        groupId: 111,
        page: 1,
        keyboard: content("什么是星蓝图？", "快捷装饰星球"),
        touch: null,
      },
    ],
    introductions: [
      {
        id: 42,
        title: "功能说明",
        sections: [
          { id: 443862490, title: "发现小栖地", body: [{ text: "发现" }], touch: null },
          { id: 443862491, title: "布景小栖地", body: [{ text: "布景" }], touch: null },
          { id: 443862498, title: "开启更多星蓝图", body: [{ text: "存储容量" }], touch: null },
        ],
      },
    ],
  };
  const result = resolveGuide(guide, guideSearchSchema.parse({ q: "容量" }), "keyboard");
  expect(result.results).toHaveLength(1);
  expect(result.page).toBe(443862498);
  expect(result.article?.pages.map(({ id }) => id)).toEqual([97, 443862498]);
  const [topic] = instructionTopics([guidePages.vignette], guide, "keyboard");
  expect(topic?.pages.map(({ id }) => id)).toEqual([443862490, 443862491]);
});
