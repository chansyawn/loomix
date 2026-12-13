/// <reference types="vite-plugin-svgr/client" />

declare const __WEBSITE_MONITORING__: {
  dsn: string;
  origin: string;
  environment: string;
  prNumber?: number;
  release: string;
  resourceRelease: string;
} | null;

declare const __WEBSITE_RESOURCE_BINDING__: import("../scripts/resource-address-config").ResourceBinding;

declare const __WEBSITE_SHOPS__: Record<
  import("./features/localization/locales").Locale,
  Pick<import("@loomix/schema/catalog").Shop, "id" | "name">[]
> | null;
