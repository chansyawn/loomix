import { getLocale } from "@/paraglide/runtime.js";

let matchPinyin: typeof import("pinyin-pro").match | undefined;

function isChinese(locale: string) {
  return locale === "zh-Hans" || locale === "zh-Hant";
}

export async function prepareNameSearch() {
  if (!isChinese(getLocale()) || matchPinyin) return;
  try {
    matchPinyin = (await import("pinyin-pro")).match;
  } catch {
    // 拼音分包不可用时仍允许文本搜索，下次需要拼音时重试。
  }
}

export function pinyinQuery(keyword: string) {
  if (!keyword || !isChinese(getLocale())) return "";
  const term = keyword
    .normalize("NFKD")
    .toLowerCase()
    .replaceAll("u\u0308", "v")
    .replace(/\p{Mark}|\s/gu, "");
  return /^[a-z0-9]*[a-z][a-z0-9]*$/.test(term) ? term : "";
}

export function prepareQuerySearch(keyword: string) {
  if (!matchPinyin && pinyinQuery(keyword)) return prepareNameSearch();
}

export function prepareRouteSearch({ location }: { location: { search: object } }) {
  const keyword = "q" in location.search ? location.search.q : undefined;
  if (typeof keyword === "string" || typeof keyword === "boolean")
    return prepareQuerySearch(String(keyword));
}

export function createSearchNormalizer() {
  const locale = getLocale();
  return (text: string) => {
    const normalized = text
      .normalize("NFKC")
      .toLocaleLowerCase(locale)
      .replace(/[ァ-ヶ]/gu, (character) => String.fromCodePoint(character.charCodeAt(0) - 0x60));
    return normalized
      .normalize("NFD")
      .replace(/(\p{Script=Latin})\p{Mark}+/gu, "$1")
      .normalize("NFC")
      .replaceAll("đ", "d")
      .replaceAll("ß", "ss")
      .replaceAll("œ", "oe")
      .replaceAll("æ", "ae")
      .replaceAll("ё", "е");
  };
}

export function prepareNameQuery(keyword: string) {
  const normalize = createSearchNormalizer();
  const term = normalize(keyword.trim());
  const initials = /^[\u1100-\u1112]+$/u.test(term);
  const pinyin = pinyinQuery(keyword);
  const match = pinyin ? matchPinyin : undefined;
  function matches(text: string) {
    if (text.includes(term)) return true;
    if (initials)
      return text
        .replace(/[가-힣]/gu, (syllable) =>
          String.fromCharCode(0x1100 + Math.floor((syllable.charCodeAt(0) - 0xac00) / 588)),
        )
        .includes(term);
    return (
      !!match &&
      /\p{Script=Han}/u.test(text) &&
      match(text, pinyin, {
        continuous: true,
        precision: "first",
        lastPrecision: "start",
        v: true,
      }) !== null
    );
  }
  return { term, normalize, matches };
}

export function createNameMatcher(keyword: string) {
  const { term, normalize, matches } = prepareNameQuery(keyword);
  return (entry: string | { name: string; aliases?: readonly string[] }) => {
    if (!term) return true;
    if (typeof entry === "string") return matches(normalize(entry));
    return (
      matches(normalize(entry.name)) || !!entry.aliases?.some((alias) => matches(normalize(alias)))
    );
  };
}
