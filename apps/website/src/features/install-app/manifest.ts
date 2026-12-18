import { localePrefix, locales, type Locale } from "@/features/localization/locales";

export const appBackgroundColor = "#fffae9";

export function appManifestPath(locale: Locale) {
  return `${localePrefix(locale)}/manifest.webmanifest`;
}

export function appManifestLocale(path: string) {
  return locales.find((locale) => appManifestPath(locale) === path);
}
