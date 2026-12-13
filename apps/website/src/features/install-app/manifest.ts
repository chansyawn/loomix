import { localePrefix, locales, type Locale } from "@/features/localization/locales";

export function appManifestPath(locale: Locale) {
  return `${localePrefix(locale)}/manifest.webmanifest`;
}

export function appManifestLocale(path: string) {
  return locales.find((locale) => appManifestPath(locale) === path);
}
