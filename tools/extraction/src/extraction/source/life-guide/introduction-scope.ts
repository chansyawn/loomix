import assert from "node:assert/strict";
import { z } from "zod";
import { hashTextKey, type Tables } from "../decode/tables.ts";
import { guideLabel } from "./text.ts";

const text = z.object({ textId: z.string().min(1), effects: z.tuple([]) });
const optionalTitle = z.union([
  text,
  z.object({ textId: z.null(), effects: z.tuple([]).nullable() }),
]);
export const dialogsSchema = z.record(
  z.string().regex(/^[1-9]\d*$/),
  z.object({
    mainTitle: optionalTitle,
    subIntroductionInfos: z.object({ title: optionalTitle, desc: text }).array(),
  }),
);

const festival = "节庆玩法，需核对当期投放和排期";
const campaign = "签到、福利或运营活动，需核对区服和参与条件";

// viewType 可复用，主标题也可能重名。逐个核对配置键，保留整组未收录的依据。
const reviews: [id: number, title: string | null, count: number, excluded?: string][] = [
  [1, "田地信息牌", 4],
  [2, "活动说明", 5],
  [3, "寄收星念", 5],
  [4, "蔬果作物种子箱", 3],
  [5, "蔬果作物稻草人", 2],
  [6, "蔬果作物园玩法介绍", 3],
  [7, "星空过客", 3],
  [8, "寄售架规则", 5],
  [9, "萨飞里探险合作指南", 3],
  [10, "好友", 3],
  [11, "好友互动", 1, "与星空过客的星光说明共用正文"],
  [12, "生息值相关说明", 2],
  [13, "配肥规则", 2, "收获时间和原料效果与配肥配置及指南 303、305 冲突"],
  [14, "房屋评分说明", 2],
  [15, "梗力收购雷达图判定规则", 1],
  [16, "小街角功能说明", 2],
  [17, "猜石玩法小讲堂", 4, "指南 907–910 已覆盖获取、猜石、开石和售卖"],
  [18, "联机购物", 1],
  [19, "络米心愿购", 1],
  [20, "烟火迎新年", 1, festival],
  [21, null, 0, "络米礼盒概率为空配置"],
  [22, "「连接测试」 充值返还说明", 3, "仅适用于连接测试充值返还"],
  [23, "树下七日七盏茶规则", 2, campaign],
  [24, "(test)测试任务活动说明", 2, "测试任务占位"],
  [25, "友邻衣橱", 2],
  [26, "新春流苏兑换规则", 3, festival],
  [28, "绣球合成与互换规则", 2, festival],
  [29, "猜灯谜规则", 2, festival],
  [30, "小街角功能说明", 1, "与小街角的街角等级说明共用正文"],
  [31, "发型染色", 5],
  [32, "友邻衣橱", 1],
  [34, "种星成长礼规则", 2, campaign],
  [35, "印象灯塔规则说明", 3],
  [36, "旅行副卡说明", 1],
  [37, "种星月卡", 2],
  [38, "关于新春小绣球", 5, festival],
  [39, "烟花除岁活动规则", 1, festival],
  [40, "新春节活动规则", 1, festival],
  [41, "装饰能力提升说明", 2],
  [42, "功能说明", 9],
  [43, "新人福利", 1, "首充套装正文仍含测试标记"],
  [44, "牵星日，相遇星光", 2, festival],
  [45, "如何参与星礼交换？", 1, festival],
  [46, "星礼节活动规则说明", 1, festival],
  [47, "牵动亲密的友邻", 2, festival],
  [48, "牵动星空的好友", 2, festival],
  [49, "烟火迎新年", 2, festival],
  [50, "声明", 1, "星蓝图合规声明"],
  [51, "说明", 3],
  [52, "好星友就这么搭规则", 3, campaign],
  [53, "暖冬集雪签规则", 3, campaign],
  [54, "关注官方社媒规则", 2, campaign],
  [55, "发型染色", 2],
  [56, "冬天送温暖规则", 2, campaign],
  [57, "新春年货铺规则", 2, campaign],
  [58, "创作激励活动规则", 3, campaign],
  [59, "来成为创作者吧规则", 2, campaign],
  [60, "新华网助农活动规则", 2, campaign],
  [61, "野咖啡代理店长规则", 2, campaign],
  [62, "致种星人的一封信规则", 1, campaign],
  [64, "绑定 Discord 账号规则", 2, campaign],
];

// 按正文键取舍，保留原始下标用于来源定位。
const omitted = new Map([
  ["MagicChatTable_StarMessageTutorial_1info", "寄念柜用途见指南 1110"],
  ["PASSER_FRIEND_INTRO_1_2", "扫码、星光和失联见指南 259、281、323"],
  ["PASSER_FRIEND_INTRO_3_1", "星空好友常驻友呼列表见指南 279"],
  ["SaleBox_Instruction_A", "寄售架升级见指南 255"],
  ["Npc_1013_Dispatch_Guide_Desc1", "物资整备见指南 920"],
  ["Npc_1013_Dispatch_Guide_Desc3", "旅途收获见指南 922"],
  ["FRIEND_INTRO_3_1", "挚友关系与回忆空间见指南 261、263、265"],
  ["MitaiScoreRule_Content_1", "房屋评分开放与奖励见指南 101"],
  ["NpcClothPage_Guide_Des1", "开放对象与指南 348 有出入，指南 349 另有碎钱换购说明"],
  ["Lighthouse_Introduction_04", "热度值见指南 1112"],
  ["Lighthouse_Introduction_06", "热度提升见指南 1113"],
  ["HabitatNBlueprint_Intro_Desc3", "模板解锁见装饰能力提升奖励"],
  ["HabitatNBlueprint_Intro_Desc4", "模板使用见指南 97、108、109"],
  ["HabitatNBlueprint_Intro_Desc5", "定制解锁见装饰能力提升奖励"],
  ["HabitatNBlueprint_Intro_Desc6", "定制与分享见指南 97、110、111"],
  ["HabitatNBlueprint_Intro_Desc7", "收录解锁见装饰能力提升奖励"],
  ["HabitatNBlueprint_Intro_Desc8", "收录与使用见指南 97、109、112、114、118"],
]);

// 仅摘录可独立阅读的原句。每项的各语言原文和摘录范围均在验收时复核。
const excerpts = new Map<number, { reason: string; select: (text: string) => string | undefined }>([
  [
    hashTextKey("SaleBox_Instruction_B_3"),
    {
      reason: "保留先领取收益，未售空时的下架条件待实测",
      // 泰语用条件词 หาก 起句，其余语言在收款说明后有句号。
      select: (text) => text.match(/^(3\.\s+.+?(?:。|\.(?= )|(?= หาก))).+$/u)?.[1],
    },
  ],
  [
    hashTextKey("Npc_1013_Dispatch_Guide_Desc2"),
    {
      reason: "指南 921 已有出发和召回，补充出发前取消",
      select: (text) => text.match(/^2\.\s*(.+)$/mu)?.[1],
    },
  ],
  [
    hashTextKey("Lighthouse_Introduction_02"),
    {
      reason: "指南 1111 已有灯塔用途，补充灯光、装饰和更新时间",
      select: (text) => text.split("\n").slice(-2).join("\n"),
    },
  ],
  [
    hashTextKey("ThemeSeason_BP_Intro_Desc_1"),
    {
      reason: "保留副卡赠送和退回，转换时点采用季卡选购与沐雪季公告一致的说明",
      select: (text) => text.split("\n").slice(0, -1).join("\n"),
    },
  ],
]);

export function introductionText(raw: string, id: number, locale: string) {
  const excerpt = excerpts.get(id);
  if (!excerpt) return raw;
  const text = raw.replaceAll("\\n", "\n");
  const result = excerpt.select(text);
  assert.ok(result && result !== text, `请复核功能说明摘录 ${locale}/${id} ${excerpt.reason}`);
  return result;
}

export function reviewIntroductions(tables: Tables, raw: unknown) {
  const dialogs = dialogsSchema.parse(raw);
  assert.deepEqual(
    Object.keys(dialogs).map(Number),
    reviews.map(([id]) => id),
    "功能说明配置有增删，请复核收录范围",
  );
  return reviews.map(([id, expected, count, excluded]) => {
    const { mainTitle, subIntroductionInfos } = dialogs[id];
    const title = mainTitle.textId && guideLabel(tables.key(mainTitle.textId) ?? "");
    assert.equal(title, expected, `功能说明主题已变化 ${id}`);
    assert.equal(subIntroductionInfos.length, count, `功能说明章节有增删 ${id}`);
    const sections = subIntroductionInfos.map(({ title, desc }) => ({
      titleKey: title.textId,
      bodyKey: desc.textId,
      excluded: omitted.get(desc.textId) ?? null,
      excerpt: excerpts.get(hashTextKey(desc.textId))?.reason ?? null,
    }));
    return { id, title, titleKey: mainTitle.textId, excluded: excluded ?? null, sections };
  });
}
