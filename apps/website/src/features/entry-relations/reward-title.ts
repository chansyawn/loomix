// 同一称号里的多个词尾必须采用同一词形，不能逐处拼接备选文本。
export function rewardTitleForms(title: string) {
  if (!/\{[MF]#/.test(title)) return title;
  const form = (gender: string) =>
    title.replace(/\{([MF])#([^{}]*)\}/g, (_, key: string, text: string) =>
      key === gender ? text : "",
    );
  return [...new Set([form("M"), form("F")])].join(" / ");
}
