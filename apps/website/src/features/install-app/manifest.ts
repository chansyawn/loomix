import { locales, type Locale } from "@/features/localization/locales";

export function appManifestPath(locale: Locale) {
  return `/${locale.toLowerCase()}/manifest.webmanifest`;
}

export function appManifestLocale(path: string) {
  return locales.find((locale) => appManifestPath(locale) === path);
}
