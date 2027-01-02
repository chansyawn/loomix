/// <reference types="vite-plugin-svgr/client" />

declare const __SEARCH_IMAGES_URL__: string;
declare const __UTILITY_ITEM_IDS__: readonly number[];
declare const __SEASON_NAVIGATION__: ReturnType<
  typeof import("./features/seasons/navigation-index").seasonNavigation
>;

declare module "cloudflare:workers" {
  export const env: import("./features/market/gateway").MarketBindings & {
    ASSETS: { fetch(request: Request): Promise<Response> };
  };
}

declare const __WEBSITE_MONITORING__: {
  dsn: string;
  origin: string;
  environment: string;
  release: string;
  tags: { resource_release: string; pr_number?: string };
} | null;

declare const __WEBSITE_RESOURCE_BINDING__: import("@loomix/resources/resource-address-config").ResourceBinding;

interface CacheStorage {
  readonly default?: Cache;
}
