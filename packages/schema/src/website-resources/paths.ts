import { z } from "zod";
import { ContextSchema, IdSchema } from "../common/identity.ts";

export const WEBSITE_FORMAT_VERSION = 2;
export const WEBSITE_RESOURCE_MANIFEST_FILE = "resource-manifest.json";
export const websiteLocale = ContextSchema.shape.locale;
export type WebsiteLocale = z.infer<typeof websiteLocale>;

export const listNames = [
  "catalog",
  "furniture",
  "dress-up",
  "creatures",
  "plants",
  "dishes",
  "miscellaneous",
  "neighbors",
  "starsea",
  "vignettes",
] as const;
export const detailNames = ["catalog", "neighbors", "islets", "vignettes"] as const;
export const toolNames = ["flowers", "hair-dyeing"] as const;
export type DetailName = (typeof detailNames)[number];
export type StaticPage =
  | `lists/${(typeof listNames)[number]}`
  | `tools/${(typeof toolNames)[number]}`
  | "home/birthdays"
  | "search-index";
export type DetailPage = `details/${DetailName}/${number}`;
export type PageKey = StaticPage | DetailPage;
export const staticPages: readonly StaticPage[] = [
  ...listNames.map((name) => `lists/${name}` as const),
  ...toolNames.map((name) => `tools/${name}` as const),
  "home/birthdays",
  "search-index",
];

const detailPattern = new RegExp(`^details/(${detailNames.join("|")})/([1-9][0-9]*)$`);
const pathPattern = /^([a-z]{2}-[A-Z]{2})\/(.+)\.json$/;

export function parseDetailId(value: string): number | null {
  const id = Number(value);
  return /^[1-9][0-9]*$/.test(value) && Number.isSafeInteger(id) ? id : null;
}

export function pageKey(path: string, locale?: WebsiteLocale): PageKey | undefined {
  const match = pathPattern.exec(path);
  if (!match || (locale ? match[1] !== locale : !websiteLocale.safeParse(match[1]).success)) return;
  const key = match[2]!;
  if (staticPages.some((page) => page === key)) return key as StaticPage;
  const detail = detailPattern.exec(key);
  if (detail && parseDetailId(detail[2]!) !== null) return key as DetailPage;
}

export function detailPage<Name extends DetailName>(
  name: Name,
  id: number,
): `details/${Name}/${number}` {
  return `details/${name}/${IdSchema.parse(id)}`;
}

export function pagePath(locale: WebsiteLocale, page: PageKey): string {
  return `${locale}/${page}.json`;
}
