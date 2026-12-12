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

function verifyMessageCatalogs(): void {
  const baseline = new Map<string, string>();
  for (const locale of locales) {
    const seen = new Set<string>();
    for (const source of ["messages", "messages/client"]) {
      const file = new URL(`./${source}/${locale}.json`, import.meta.url);
      const messages: Record<string, unknown> = JSON.parse(readFileSync(file, "utf8"));
      for (const [key, message] of Object.entries(messages)) {
        if (seen.has(key) || typeof message !== "string" || !message.trim())
          throw new Error(`界面译文重名或为空：${locale}/${key}`);
        seen.add(key);
        const signature = [source, ...(message.match(/\{\w+\}/g) ?? []).sort()].join("/");
        if (locale === locales[0]) baseline.set(key, signature);
        else if (baseline.get(key) !== signature)
          throw new Error(`界面译文来源或占位符不一致：${locale}/${key}`);
      }
    }
    for (const key of baseline.keys())
      if (!seen.has(key)) throw new Error(`缺少界面译文：${locale}/${key}`);
  }
}

export const paraglide = () => {
  verifyMessageCatalogs();
  return paraglideVitePlugin(options);
};

export async function compileMessages() {
  verifyMessageCatalogs();
  await compile(options);
}

if (import.meta.main) await compileMessages();
