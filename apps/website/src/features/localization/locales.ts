export const locales = [
  "zh-Hans",
  "zh-Hant",
  "en",
  "ja",
  "fr",
  "de",
  "es",
  "pt",
  "ru",
  "ko",
  "th",
  "vi",
  "id",
  "tr",
  "it",
] as const;
export type Locale = (typeof locales)[number];

export function localePrefix(locale: Locale) {
  return `/${locale.toLowerCase()}`;
}

export function resourceLocale(locale: Locale) {
  return locale === "zh-Hans" ? "zh-CN" : locale;
}

export const languageNames = {
  "zh-Hans": "简体中文",
  "zh-Hant": "繁體中文",
  en: "English",
  ja: "日本語",
  fr: "Français",
  de: "Deutsch",
  es: "Español",
  pt: "Português",
  ru: "Русский",
  ko: "한국어",
  th: "ไทย",
  vi: "Tiếng Việt",
  id: "Bahasa Indonesia",
  tr: "Türkçe",
  it: "Italiano",
} satisfies Record<Locale, string>;

export function requestedLocale(header: string | null): Locale | undefined {
  const preferences = (header ?? "").split(",").flatMap((range) => {
    const [tag, ...parameters] = range.trim().split(";");
    const weight = parameters.map((part) => part.trim()).find((part) => /^q\s*=/i.test(part));
    const value = weight?.slice(weight.indexOf("=") + 1).trim() ?? "1";
    if (!/^(?:0(?:\.\d{0,3})?|1(?:\.0{0,3})?)$/.test(value) || Number(value) === 0) return [];
    return [{ tag: tag.trim(), weight: Number(value) }];
  });
  preferences.sort((left, right) => right.weight - left.weight);
  for (const { tag } of preferences) {
    let locale: Intl.Locale;
    try {
      locale = new Intl.Locale(tag);
    } catch {
      continue;
    }
    if (locale.language === "zh")
      return locale.maximize().script === "Hant" ? "zh-Hant" : "zh-Hans";
    const match = locales.find((supported) => supported === locale.language);
    if (match) return match;
  }
}
