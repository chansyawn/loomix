import { match } from "pinyin-pro";

export const normalizeSearchText = (text: string) =>
  text
    .normalize("NFKC")
    .replace(/[ァ-ヶ]/gu, (character) => String.fromCodePoint(character.charCodeAt(0) - 0x60))
    .toLowerCase();

export function createNameMatcher(keyword: string): (name: string) => boolean {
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
