import { m } from "@/paraglide/messages.js";
import type { RewardItem } from "./reward-data";

export function rewardTitleLabel(kind: RewardItem["displayKind"]) {
  if (kind === "titlePrefix") return m.title_prefix();
  if (kind === "titleSuffix") return m.title_suffix();
  if (kind === "title") return m.player_title();
}

// 同一称号里的多个词尾必须采用同一词形，不能逐处拼接备选文本。
export function rewardTitleForms(title: string) {
  const token = /\{(M|F|N|PL)#([^{}]*)\}/g;
  if (!title.match(token)) return title;
  // 部分语言只标出阴性词尾，阳性用原词。中性和复数仅在明确给出时展示。
  const forms = new Set<string>();
  for (const form of ["M", "F", "N", "PL"]) {
    if (form !== "M" && form !== "F" && !title.includes(`{${form}#`)) continue;
    const label = title.replace(token, (_, key: string, text: string) =>
      key === form ? text : "",
    );
    if (label) forms.add(label);
  }
  return [...forms].join(" / ");
}
