import { compile, type CompilerOptions } from "@inlang/paraglide-js";
import { fileURLToPath } from "node:url";
import { locales } from "./src/features/localization/locales.ts";

export const paraglideOptions = {
  outputStructure: "locale-modules",
  emitTsDeclarations: true,
  project: fileURLToPath(new URL("./project.inlang", import.meta.url)),
  outdir: fileURLToPath(new URL("./src/paraglide", import.meta.url)),
  strategy: ["url", "cookie", "custom-language-header", "baseLocale"],
  cookieName: "loomix-language",
  urlPatterns: [
    { pattern: "/", localized: locales.map((locale) => [locale, `/${locale.toLowerCase()}`]) },
    {
      pattern: "/:path(.*)",
      localized: locales.map((locale) => [locale, `/${locale.toLowerCase()}/:path(.*)`]),
    },
  ],
  routeStrategies: [
    ...["/sitemap.xml", "/robots.txt", "/monitoring"].map((match) => ({
      match,
      exclude: true as const,
    })),
    ...["/assets/:path(.*)", "/resources/:path(.*)", "/_serverFn/:path(.*)"].map((match) => ({
      match,
      exclude: true as const,
    })),
  ],
} satisfies CompilerOptions;

if (import.meta.main) await compile(paraglideOptions);
