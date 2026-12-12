import { match } from "pinyin-pro";
import { getLocale } from "@/paraglide/runtime.js";

export function createSearchNormalizer() {
  const locale = getLocale();
  return (text: string) => {
    const normalized = text
      .normalize("NFKC")
      .replace(/[ァ-ヶ]/gu, (character) => String.fromCodePoint(character.charCodeAt(0) - 0x60));
    return locale === "tr" ? normalized.toLocaleLowerCase(locale) : normalized.toLowerCase();
  };
}

export function createNameMatcher(keyword: string): (name: string) => boolean {
  const normalizeSearchText = createSearchNormalizer();
  const term = normalizeSearchText(keyword.trim());
  if (!term) return () => true;

  const pinyin = term
    .normalize("NFD")
    .replaceAll("u\u0308", "v")
    .replace(/\p{Mark}|\s/gu, "");
  const searchByPinyin = /^[a-z0-9]+$/.test(pinyin) && /[a-z]/.test(pinyin);

  return (name) => {
    const text = normalizeSearchText(name);
    return (
      text.includes(term) ||
      (searchByPinyin &&
        /\p{Script=Han}/u.test(text) &&
        match(text, pinyin, {
          continuous: true,
          precision: "first",
          lastPrecision: "start",
          v: true,
        }) !== null)
    );
  };
}
