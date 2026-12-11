import { readFileSync } from "node:fs";
import { compile, paraglideVitePlugin, type CompilerOptions } from "@inlang/paraglide-js";
import { fileURLToPath } from "node:url";
import { locales } from "./src/features/localization/locales.ts";

const options = {
  // 网站打包和资料投影分别运行，二者共用可直接导入的消息文件。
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
    ...["/sitemap.xml", "/robots.txt", "/monitoring", "/manifest.webmanifest"].map((match) => ({
      match,
      exclude: true as const,
    })),
    ...["/assets/:path(.*)", "/resources/:path(.*)", "/_serverFn/:path(.*)"].map((match) => ({
      match,
      exclude: true as const,
    })),
  ],
} satisfies CompilerOptions;

function verifyMessageCatalogs(): void {
  const catalogs = locales.map((locale) => {
    const file = new URL(`./messages/${locale}.json`, import.meta.url);
    return { locale, messages: JSON.parse(readFileSync(file, "utf8")) as Record<string, unknown> };
  });
  const baseline = Object.keys(catalogs[0]!.messages).sort().join("\n");
  for (const { locale, messages } of catalogs) {
    if (
      Object.keys(messages).sort().join("\n") !== baseline ||
      Object.values(messages).some((message) => typeof message !== "string" || !message.trim())
    )
      throw new Error(`界面译文目录缺项或为空：${locale}`);
  }
}

export const paraglide = () => {
  verifyMessageCatalogs();
  return paraglideVitePlugin(options);
};

if (import.meta.main) {
  verifyMessageCatalogs();
  await compile(options);
}
