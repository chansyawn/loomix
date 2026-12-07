import type { FileRoutesByTo } from "@/routeTree.gen";
import { site } from "@/features/site-info/site";
import type { ShopPath } from "@/features/shops/location";

export type StaticRoutePath = Exclude<keyof FileRoutesByTo, `${string}$${string}`>;

export function canonicalUrl(path: StaticRoutePath | ShopPath): string {
  return new URL(path, `https://${site.domain}`).href;
}

export function formatPageTitle(title: string): string {
  return `${title}｜${site.name}`;
}

export function pageHead(path: StaticRoutePath | ShopPath, title: string, description: string) {
  return {
    meta: [{ title }, { name: "description", content: description }],
    links: [{ rel: "canonical", href: canonicalUrl(path) }],
  };
}
