/// <reference types="vite-plugin-svgr/client" />

declare const __WEBSITE_MONITORING__: {
  dsn: string;
  origin: string;
  environment: string;
  prNumber?: number;
  release: string;
  resourceRelease: string;
} | null;

declare const __WEBSITE_RESOURCE_BINDING__: {
  formatVersion: number;
  locale: "zh-CN" | "en-US";
  gameVersion: string;
};
