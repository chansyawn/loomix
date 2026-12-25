import type { GuideContent, GuideInput } from "@loomix/schema/life-guide";

// 仅处理已核对的错位定界符。若上游修正了原文，匹配自然失效。
function correctMarkup(text: string, id: number, locale: string) {
  if (id === 10 && locale === "fr")
    return text.replace(
      "KeyIcon_F.png>[LAYOUT_TOUCH#le bouton pour récupération]]",
      "KeyIcon_F.png>][LAYOUT_TOUCH#le bouton pour récupération]",
    );
  if (id === 11 && locale === "ru")
    return text.replace("…KeyIcon_Tab.png", "UISprite/Load/Common/ShortCut/PC/KeyIcon_Tab.png");
  if ((id === 81 || id === 92) && locale === "it")
    return text.replace("oppure </color>Riponi</color>", "oppure <color=#be6106>Riponi</color>");
  if (id === 193)
    return text.replace(/<color=#be6106>([、,] *)<color=#be6106>/u, "</color>$1<color=#be6106>");
  return text;
}

function normalize(text: string) {
  return text
    .replaceAll("\\n", "\n")
    .replaceAll("{NON_BREAK_SPACE}", "\u00a0")
    .replace(/\{F#[^}]*\}\{M#([^}]*)\}|\{M#([^}]*)\}\{F#[^}]*\}/gu, "$1$2")
    .trim();
}

export function guideLabel(text: string) {
  const label = normalize(text).replace(/\s*\n\s*/gu, " ");
  if (!label || /[{}<>]|\[LAYOUT_/u.test(label)) throw new Error(`生活指南标题异常 ${text}`);
  return label;
}

function keyName(token: string) {
  if (token === "<dynamicsprite=UISprite/Load/LayerIcon/Icon_HUD_Leave.png>") return "Leave";
  const match =
    /^(?:\[key_display:(\w+)\]|<dynamicsprite=\[keymouse_img:(\w+)\]>|<dynamicsprite=UISprite\/Load\/Common\/ShortCut\/PC\/KeyIcon_(\w+)\.png>)$/u.exec(
      token,
    );
  const key = match && (match[1] || match[2] || match[3]);
  if (!key || !/^(?:[A-Z]|Tab|LeftShift|Alt|Escape|RightMouse|LeftMouse)$/u.test(key))
    throw new Error(`未知生活指南按键 ${token}`);
  return key;
}

export function guideBody(raw: string, id: number, locale: string, input: GuideInput) {
  const selected = input === "touch" ? "TOUCH" : "KEYMOUSE";
  const text = normalize(
    correctMarkup(raw, id, locale).replace(
      /\[LAYOUT_(KEYMOUSE|TOUCH|JOYPAD)#((?:\[[^\]]+\]|[^[\]])*)\]/gu,
      (_, layout: string, value: string) => (layout === selected ? value : ""),
    ),
  );
  const body: GuideContent["body"] = [];
  const styles = new Set<string>();
  for (const token of text.split(/(<[^>]+>|\[key_display:[^\]]+\])/gu)) {
    if (!token) continue;
    const tag = /^<(\/?)(color|style|i)(?:=#be6106|=Highlight)?>$/u.exec(token);
    if (tag) {
      const [, closing, name] = tag;
      if (closing ? !styles.delete(name) : styles.has(name))
        throw new Error(`生活指南样式不匹配 ${locale}/${id}/${input} ${token}`);
      if (!closing) styles.add(name);
      continue;
    }
    const key = token.startsWith("<dynamicsprite=") || token.startsWith("[key_display:");
    if (!key && /[{}<>]|\[(?:LAYOUT_|key_)/u.test(token))
      throw new Error(`未知生活指南标记 ${locale}/${id}/${input} ${token}`);
    body.push({
      text: key ? keyName(token) : token,
      ...(key && { key: true }),
      ...((styles.has("color") || styles.has("style")) && { highlight: true }),
      ...(styles.has("i") && { italic: true }),
    });
  }
  if (!body.length || styles.size) throw new Error(`生活指南正文不完整 ${locale}/${id}/${input}`);
  return body;
}
