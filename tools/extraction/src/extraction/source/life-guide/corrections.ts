import { ContextSchema, type DatasetContext } from "@loomix/schema/common";
import { digest } from "../../../workflow/hashing.ts";
import type { TranslationLocale } from "../decode/textmap.ts";
import type { GuidePair } from "./rows.ts";

type Locale = DatasetContext["locale"];

interface Correction {
  id: number;
  reason: string;
  sharedBody?: boolean;
  originalHashes: Partial<Record<Locale, string>>;
  fix: (text: string) => string;
}

const riponi = {
  reason: "收回指令的强调起始标签误写为结束标签",
  fix: (text: string) =>
    text.replace("oppure </color>Riponi</color>", "oppure <color=#be6106>Riponi</color>"),
};
const mouse = "<dynamicsprite=UISprite/Load/Common/ShortCut/PC/KeyIcon_LeftMouse.png>";

// 每种语言单独记录修正前的正文摘要，避免客户端修复后被相同的输出掩盖。
const corrections: Correction[] = [
  {
    id: 10,
    reason: "批量拾取的触屏说明嵌入键鼠分支",
    sharedBody: true,
    originalHashes: {
      fr: "0067ae8c1f9017a29b19916490da81a2e6facef788969c317a83ba40a9b1e941",
    },
    fix: (text) =>
      text.replace(
        "KeyIcon_F.png>[LAYOUT_TOUCH#le bouton pour récupération]]",
        "KeyIcon_F.png>][LAYOUT_TOUCH#le bouton pour récupération]",
      ),
  },
  {
    id: 11,
    reason: "工具环的 Tab 图标路径截断",
    originalHashes: {
      ru: "cbf04a52cb1f3afa23ef2e324e7d61417dcb3eada56c281ff47df83f6420af5e",
    },
    fix: (text) =>
      text.replace("…KeyIcon_Tab.png", "UISprite/Load/Common/ShortCut/PC/KeyIcon_Tab.png"),
  },
  {
    id: 71,
    reason: "装修镜头的独立键鼠说明多出右方括号",
    originalHashes: {
      "zh-CN": "7baaa82da9ede2fead4f492dd713ccac062f1606dbbb80a709408309092536b5",
      "zh-Hant": "c60ca3bf23c4b473ee36b1e074b03d843fc739aca174c342029df36a9a1518cf",
      vi: "70916a0cc0988ca48012642d21b088e39bab1b59305afc704ee669fdf1f64e4b",
      tr: "7affaee10e1c59ca22bdc2ebc5864541cbe977fe1526b033cc7fa6b8324fa04a",
    },
    fix(text) {
      // 设备分支内同形的右括号用于闭合分支。
      if (text.includes("[LAYOUT_")) return text;
      return text.replace("<dynamicsprite=[keymouse_img:D]>]", "<dynamicsprite=[keymouse_img:D]>");
    },
  },
  {
    id: 81,
    ...riponi,
    originalHashes: {
      it: "f829644b7a5f2f44d4fdc42b4038bbd73e3fb25cb34c8c62ff8bb2f4bae9ed63",
    },
  },
  {
    id: 92,
    ...riponi,
    originalHashes: {
      it: "25437422125dba02643ff04f1736a21cb82eec5db3b4ad1e73073f1a23224108",
    },
  },
  {
    id: 193,
    reason: "邀约指令之间的强调标签未闭合",
    originalHashes: {
      "zh-CN": "8f955d9d0d472061a3098293d9e0c8213cd960fce31ad7afd457a0e9321b4c6d",
      "zh-Hant": "7127687f1b769dbd97208a90370b940d91830f8906db08e8cf5aa9783a7f3366",
      ru: "e7fe145ebc6b4d419d8a50ba69a1f1d906da14dc43333b675d6f7c8dd4536e42",
      ko: "680f304f613ac24151cf4c058fe36d509c7b51441047071456cdf36deca1111e",
      vi: "de1b30937cebc6d5f83ad5712f353620611559e26dd92acf77451fb3f31f7500",
      id: "e792ab4f061a3e9de2470bf0399d18d9d83ccaad4099d63ddda57e8b6bd677a7",
    },
    fix: (text) =>
      text.replace(/<color=#be6106>([、,] *)<color=#be6106>/u, "</color>$1<color=#be6106>"),
  },
  {
    id: 305,
    reason: "印尼语把健壮肥对应的食物原料也写成了植物",
    sharedBody: true,
    originalHashes: {
      id: "b889a9925aebee4fc2c22cbcd7a4628ba5ab0f8a0c1d7ccea8006e95a94155be",
    },
    fix: (text) =>
      text.replace(
        "Bahan tipe tanaman lebih cenderung menghasilkan Fertilizer jenis ketahanan",
        "Bahan tipe makanan lebih cenderung menghasilkan Fertilizer jenis ketahanan",
      ),
  },
  {
    id: 331,
    reason: "当面赠礼的鼠标左键图标落在设备分支之外",
    sharedBody: true,
    originalHashes: {
      fr: "4cd84bfdc8019f2bd61d5571b1e3a09ea7e62320c232672ea8c0078d0b41be1b",
    },
    // 按简中触屏说明显示按钮，鼠标图标只属于键鼠分支。
    fix: (text) =>
      text.replace(
        `[LAYOUT_TOUCH#appuyant sur][LAYOUT_KEYMOUSE#cliquant sur] ${mouse}`,
        `[LAYOUT_TOUCH#appuyant sur le bouton][LAYOUT_KEYMOUSE#cliquant sur ${mouse}]`,
      ),
  },
];

export function correctMarkup(text: string, id: number, locale: string) {
  const rule = corrections.find((entry) => entry.id === id);
  return rule && Object.hasOwn(rule.originalHashes, locale) ? rule.fix(text) : text;
}

export function verifyGuideCorrections(
  pages: ReadonlyMap<number, GuidePair>,
  translate: (key: number, locale: TranslationLocale) => string | null,
) {
  const issues: string[] = [];
  for (const { id, reason, sharedBody, originalHashes, fix } of corrections) {
    const page = pages.get(id);
    if (!page || (sharedBody && page.touch?.bodyKey)) {
      const change = page ? "触屏已改用独立正文" : "分页缺失或未投放";
      for (const locale of Object.keys(originalHashes))
        issues.push(`${locale}/${id}（${reason}）：${change}`);
      continue;
    }
    const { body, bodyKey } = page.keyboard;
    for (const locale of ContextSchema.shape.locale.options) {
      const original = locale === "zh-CN" ? body : translate(bodyKey, locale);
      const expected = originalHashes[locale];
      const address = `${locale}/${id}（${reason}）`;
      if (!original) {
        if (expected) issues.push(`${address}：正文缺失`);
        continue;
      }
      const matches = fix(original) !== original;
      if (!expected) {
        if (matches) issues.push(`${address}：新增匹配语言`);
      } else if (!matches) {
        issues.push(`${address}：原文片段已不匹配`);
      } else {
        const actual = digest(original);
        if (actual !== expected)
          issues.push(`${address}：正文已变化，原文片段仍匹配，新摘要 ${actual}`);
      }
    }
  }
  if (issues.length)
    throw new Error(
      `生活指南原文或修正范围已变化，请复核并移除已失效的修正，部分修复时缩小语言范围：\n${issues.join("\n")}`,
    );
}
