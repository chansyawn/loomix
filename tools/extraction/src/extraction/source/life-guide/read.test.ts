import { expect, test } from "vite-plus/test";
import { createFixture } from "../neighbors/fixtures/tables.ts";
import { verifyGuideCorrections } from "./corrections.ts";
import { introductionBody } from "./introductions.ts";
import { groupGuideRecords, guideRows, guideTable, guideText, type GuideRecord } from "./rows.ts";
import { guideBody, guideLabel } from "./text.ts";
import { guideVideoInput } from "./videos.ts";

const first: GuideRecord = {
  row: { root: 725, rowOffset: 42 },
  id: 1,
  categoryId: 1,
  groupId: 3,
  order: 1,
  page: 1,
  title: "移动",
  body: "使用摇杆",
  category: "基础功能",
  device: 1,
  icon: "icon",
  image: "move",
  video: null,
  categoryKey: 10,
  titleKey: 11,
  bodyKey: 12,
};
const second = { ...first, page: 2, id: 2, order: 4, image: "move2" };
const touch = { ...first, id: 3, device: 2, titleKey: 13, body: null, bodyKey: 0 };

test("以首条分页排序，保留同文异图、触屏继承和未投放依据", () => {
  const excluded = { ...first, groupId: 5, id: 5, body: "[test]暂未投放此游戏" };
  const other = { ...first, groupId: 4, id: 4, order: 2 };
  const result = groupGuideRecords([second, other, touch, excluded, first]);
  expect(result.excluded).toEqual([5]);
  expect(result.pages.map(({ keyboard }) => keyboard.id)).toEqual([1, 2, 4]);
  const translations = new Map([
    [11, "Mover"],
    [13, "Andar"],
    [12, "[LAYOUT_TOUCH#Toque][LAYOUT_KEYMOUSE#Clique]"],
  ]);
  const text = guideText(result.pages[0], "pt", (key) => translations.get(key) ?? null);
  expect(text.touch).toEqual({ title: "Andar", body: [{ text: "Toque" }] });
  expect(text.keyboard).toEqual({ title: "Mover", body: [{ text: "Clique" }] });
});

test("逐语言比较触屏内容，继承或相同内容不重复展示，同文异图保留切换", () => {
  const pair = { keyboard: first, touch: { ...touch, image: null } };
  const shared = (key: number) => (key === 12 ? "按住" : "移动");
  expect(guideText(pair, "zh-CN", shared).hasTouch).toBe(false);
  expect(guideText(pair, "en", (key) => (key === 13 ? "Move" : "Walk")).hasTouch).toBe(true);
  expect(
    guideText({ keyboard: first, touch: { ...touch, image: "touch" } }, "zh-CN", shared).hasTouch,
  ).toBe(true);
  const keyboard = { ...first, video: "Tutorial/PickUp_enc.usm" };
  expect(guideText({ keyboard, touch }, "zh-CN", shared).hasTouch).toBe(false);
  expect(
    guideText(
      { keyboard, touch: { ...touch, video: "Tutorial/PickUp_phone_enc.usm" } },
      "en",
      shared,
    ).hasTouch,
  ).toBe(true);
});

test("功能说明按当前语言解析操作分支，只在键鼠和触屏文案有区别时提供切换", () => {
  expect(introductionBody("[LAYOUT_KEYMOUSE#Press][LAYOUT_TOUCH#Tap]", 42, "en")).toEqual({
    body: [{ text: "Press" }],
    touch: [{ text: "Tap" }],
  });
  expect(introductionBody("[LAYOUT_KEYMOUSE#选择][LAYOUT_TOUCH#选择]", 42, "zh-CN")).toEqual({
    body: [{ text: "选择" }],
    touch: null,
  });
  const instruction =
    "[LAYOUT_KEYMOUSE#Click][LAYOUT_TOUCH#Tap] <style=Highlight_Teaching>Reply</style>";
  expect(introductionBody(instruction, 1261466590, "en")).toEqual({
    body: [{ text: "Click " }, { text: "Reply", highlight: true }],
    touch: [{ text: "Tap " }, { text: "Reply", highlight: true }],
  });
});

test("孤立设备、重复、断页或部分未投放的篇目需要复核", () => {
  for (const rows of [
    [touch],
    [first, first],
    [first, { ...first, id: 6 }],
    [second],
    [first, { ...second, body: "[test]暂未投放此游戏" }],
  ])
    expect(() => groupGuideRecords(rows)).toThrow();
});

test("先选设备分支再处理跨分支强调、按键、换行和词形", () => {
  const body =
    "<color=#be6106>[LAYOUT_KEYMOUSE#按[key_display:F]][LAYOUT_TOUCH#点击]</color>[LAYOUT_JOYPAD#按钮]\n<i>1</i>";
  expect(guideBody(body, 1, "zh-CN", "keyboard")).toEqual([
    { text: "按", highlight: true },
    { text: "F", key: true, highlight: true },
    { text: "\n" },
    { text: "1", italic: true },
  ]);
  expect(guideBody(body, 1, "zh-CN", "touch")[0]).toEqual({ text: "点击", highlight: true });
  expect(guideLabel("segur{M#o}{F#a}")).toBe("seguro");
  expect(() => guideBody("<unknown>内容", 1, "zh-CN", "touch")).toThrow();
});

test("限定来源修正嵌套分支、截断按键与反向标签", () => {
  const french =
    "[LAYOUT_KEYMOUSE#<dynamicsprite=UISprite/Load/Common/ShortCut/PC/KeyIcon_F.png>[LAYOUT_TOUCH#le bouton pour récupération]]";
  expect(guideBody(french, 10, "fr", "touch")[0].text).toBe("le bouton pour récupération");
  expect(guideBody(french, 10, "fr", "keyboard")[0].text).toBe("F");
  expect(guideBody("<dynamicsprite=…KeyIcon_Tab.png>", 11, "ru", "keyboard")[0].text).toBe("Tab");
  expect(guideBody("oppure </color>Riponi</color>", 92, "it", "touch").at(-1)?.highlight).toBe(
    true,
  );
  expect(
    guideBody(
      "<color=#be6106>等待<color=#be6106>、<color=#be6106>跟随</color>",
      193,
      "zh-CN",
      "touch",
    )[1],
  ).toEqual({ text: "、" });
});

test("法语当面赠礼只在键鼠说明中保留鼠标左键", () => {
  const mouse = "<dynamicsprite=UISprite/Load/Common/ShortCut/PC/KeyIcon_LeftMouse.png>";
  const text = `en [LAYOUT_TOUCH#appuyant sur][LAYOUT_KEYMOUSE#cliquant sur] ${mouse} pour le lui remettre.`;
  expect(guideBody(text, 331, "fr", "touch")).toEqual([
    { text: "en appuyant sur le bouton pour le lui remettre." },
  ]);
  expect(guideBody(text, 331, "fr", "keyboard")).toEqual([
    { text: "en cliquant sur " },
    { text: "LeftMouse", key: true },
    { text: " pour le lui remettre." },
  ]);
});

test("装修镜头说明去掉多余的右括号，保留按键强调和正常设备分支", () => {
  const key = "<dynamicsprite=[keymouse_img:D]>";
  expect(guideBody(`<color=#be6106>${key}] tuşlarına bas</color>`, 71, "tr", "keyboard")).toEqual([
    { text: "D", key: true, highlight: true },
    { text: " tuşlarına bas", highlight: true },
  ]);
  const layout = `[LAYOUT_KEYMOUSE#${key}][LAYOUT_TOUCH#滑动左摇杆]`;
  expect(guideBody(layout, 71, "zh-CN", "keyboard")).toEqual([{ text: "D", key: true }]);
  expect(guideBody(layout, 71, "zh-CN", "touch")).toEqual([{ text: "滑动左摇杆" }]);
});

test("同一分页的各语言分别复核，官方修复前后输出相同也能识别", () => {
  const keys = Array.from("WSAD", (key) => `<dynamicsprite=[keymouse_img:${key}]>`).join("");
  const body = `在装修模式中，<color=#be6106>点击${keys}]</color>可移动镜头，<color=#be6106>按住鼠标右键滑动</color>可旋转镜头。`;
  const pages = new Map([[71, { keyboard: { ...first, id: 71, body }, touch: null }]]);
  const corrected = `${keys} tuşlarına bas`;
  expect(guideBody(corrected, 71, "tr", "keyboard")).toEqual(
    guideBody(`${keys}] tuşlarına bas`, 71, "tr", "keyboard"),
  );
  const translations = new Map([
    ["tr", corrected],
    ["vi", `Đã đổi nội dung ${keys}]`],
    ["en", `Press ${keys}]`],
  ]);
  const verify = () =>
    verifyGuideCorrections(pages, (_, locale) => translations.get(locale) ?? null);
  expect(verify).toThrow(/tr\/71.*装修镜头.*原文片段已不匹配/u);
  expect(verify).toThrow(/vi\/71.*正文已变化，原文片段仍匹配/u);
  expect(verify).toThrow(/en\/71.*新增匹配语言/u);
  expect(verify).toThrow(/zh-Hant\/71.*正文缺失/u);
  expect(verify).not.toThrow("zh-CN/71");
});

test("生活指南视频按设备选择，触屏缺视频时沿用键鼠来源", () => {
  const keyboard = { ...first, video: "Tutorial/PickUp_enc.usm" };
  const touchRecord = {
    ...touch,
    video: "Tutorial/PickUp_phone_enc.usm",
    row: { root: guideTable, rowOffset: 43 },
  };
  expect(guideVideoInput({ keyboard, touch: null }, "keyboard", 1)).toEqual({
    use: "guidePage:1:keyboard.video",
    pageId: 1,
    input: "keyboard",
    reference: "Tutorial/PickUp_enc.usm",
    sources: [
      {
        kind: "table",
        file: "prepared/ed.obb",
        table: guideTable,
        rowOffset: 42,
        fields: [1, 14, 15],
      },
    ],
  });
  expect(guideVideoInput({ keyboard, touch: touchRecord }, "touch", 1)).toEqual({
    use: "guidePage:1:touch.video",
    pageId: 1,
    input: "touch",
    reference: "Tutorial/PickUp_phone_enc.usm",
    sources: [
      {
        kind: "table",
        file: "prepared/ed.obb",
        table: guideTable,
        rowOffset: 43,
        fields: [1, 14, 15],
      },
    ],
  });
  const inherited = { keyboard, touch: { ...touchRecord, video: null } };
  expect(guideVideoInput(inherited, "touch", 1)).toEqual({
    use: "guidePage:1:touch.video",
    pageId: 1,
    input: "touch",
    reference: "Tutorial/PickUp_enc.usm",
    sources: [
      {
        kind: "table",
        file: "prepared/ed.obb",
        table: guideTable,
        rowOffset: 42,
        fields: [1, 14, 15],
      },
      {
        kind: "table",
        file: "prepared/ed.obb",
        table: guideTable,
        rowOffset: 43,
        fields: [1, 14, 15],
      },
    ],
  });
  expect(guideVideoInput({ keyboard: first, touch: null }, "keyboard", 1)).toBeNull();
});

test("读取客户端时复核已退出收录的分页和改用独立正文的触屏说明", ({ onTestFinished }) => {
  const category = { text: "社交" };
  const title = { text: "如何赠礼？" };
  const row = (id: number, device: number, text: string) => [
    1,
    id,
    category,
    "icon",
    null,
    1,
    1,
    title,
    null,
    null,
    1,
    null,
    { text },
    null,
    null,
    device,
  ];
  const fixture = createFixture({
    [guideTable]: [row(331, 1, "点击鼠标左键"), row(332, 2, "点击按钮")],
  });
  onTestFinished(fixture.cleanup);
  const read = () => guideRows(fixture.input.tables);
  expect(read).toThrow(/fr\/331.*当面赠礼.*触屏已改用独立正文/u);
  expect(read).toThrow(/it\/81.*分页缺失或未投放/u);
  expect(read).toThrow(/it\/92.*分页缺失或未投放/u);
});
