/// <reference types="vite-plugin-svgr/client" />

declare const __SEARCH_IMAGES_URL__: string;

declare module "cloudflare:workers" {
  export const env: { ASSETS: { fetch(request: Request): Promise<Response> } };
}

declare const __WEBSITE_MONITORING__: {
  dsn: string;
  origin: string;
  environment: string;
  prNumber?: number;
  release: string;
  resourceRelease: string;
} | null;

declare const __WEBSITE_RESOURCE_BINDING__: import("../scripts/resource-address-config").ResourceBinding;
