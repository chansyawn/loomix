import { compile, type CompilerOptions } from "@inlang/paraglide-js";
import { fileURLToPath } from "node:url";
import { localePrefix, locales } from "./src/features/localization/locales.ts";

export const paraglideOptions = {
  outputStructure: "locale-modules",
  emitTsDeclarations: true,
  project: fileURLToPath(new URL("./project.inlang", import.meta.url)),
  outdir: fileURLToPath(new URL("./src/paraglide", import.meta.url)),
  strategy: ["url", "cookie", "custom-language-header", "baseLocale"],
  cookieName: "loomix-language",
  trailingSlash: "never",
  urlPatterns: [
    {
      pattern: "/:path(.*)?",
      localized: locales.map((locale) => [locale, `${localePrefix(locale)}/:path(.*)?`]),
    },
  ],
  routeStrategies: [
    ...["/robots.txt", "/README.md", "/monitoring"].map((match) => ({
      match,
      exclude: true as const,
    })),
    ...["/assets/:path(.*)", "/resources/:path(.*)", "/_serverFn/:path(.*)"].map((match) => ({
      match,
      exclude: true as const,
    })),
  ],
} satisfies CompilerOptions;

export const paraglideBuildOptions = {
  ...paraglideOptions,
  outputStructure: "message-modules",
  emitTsDeclarations: false,
  outdir: fileURLToPath(new URL("./.paraglide-build", import.meta.url)),
} satisfies CompilerOptions;

if (import.meta.main) await compile(paraglideOptions);
