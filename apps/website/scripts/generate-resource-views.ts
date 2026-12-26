import { AsyncLocalStorage } from "node:async_hooks";
import type { Locale } from "../src/features/localization/locales.ts";
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createServer, type ViteDevServer } from "vite";
import { compile } from "@inlang/paraglide-js";
import { paraglideOptions } from "../paraglide.config.ts";
import { encodeViewFiles } from "./resource-views/files.ts";
import { z } from "zod";
import { DatasetSchema, parseDataset } from "@loomix/schema/dataset";
import { parseImageIndex } from "@loomix/schema/assets";
import {
  buildSearchIndex,
  datasetFile,
  WEBSITE_IMAGE_INDEX_FILE,
  translatedWebsiteLocales,
  searchIndexFile,
  type WebsiteViewLocale,
  WEBSITE_IMAGE_INVENTORY_FILE,
  WEBSITE_VIDEO_INVENTORY_FILE,
  WebsiteVideoInventorySchema,
  WEBSITE_RESOURCE_MANIFEST_FILE,
  WEBSITE_RESOURCE_FORMAT_VERSION,
  WebsiteResourceManifestSchema,
  type WebsiteResourceManifest,
} from "@loomix/schema/website-resources";

function fileDigest(bytes: Buffer) {
  return { sha256: createHash("sha256").update(bytes).digest("hex"), bytes: bytes.length };
}

export async function generateResourceViews(
  directory: string,
  source: string,
  translationDirectory: string,
) {
  const [sourceBytes, indexBytes, videoBytes] = await Promise.all([
    readFile(source),
    readFile(path.join(directory, WEBSITE_IMAGE_INDEX_FILE)),
    readFile(path.join(directory, WEBSITE_VIDEO_INVENTORY_FILE)),
  ]);
  const dataset = parseDataset(JSON.parse(sourceBytes.toString("utf8")));
  const imageIndex = parseImageIndex(JSON.parse(indexBytes.toString("utf8")));
  const videoInventory = WebsiteVideoInventorySchema.parse(JSON.parse(videoBytes.toString("utf8")));
  const { datasetId, locale } = dataset.context;
  if (locale !== "zh-CN") throw new Error("主资料语言必须为 zh-CN");
  const website = fileURLToPath(new URL("../", import.meta.url));
  const workspace = await mkdtemp(path.join(website, "node_modules/.loomix-views-"));
  let server: ViteDevServer | undefined;
  try {
    const outdir = path.join(workspace, "paraglide");
    await compile({ ...paraglideOptions, outdir, emitTsDeclarations: false });
    server = await createServer({
      root: website,
      cacheDir: path.join(workspace, "vite"),
      configFile: false,
      envDir: false,
      server: { middlewareMode: true, watch: null, ws: false },
      resolve: { tsconfigPaths: true, alias: { "@/paraglide": outdir } },
    });
    const { deriveWebsiteViews, overwriteServerAsyncLocalStorage } = (await server.ssrLoadModule(
      "/scripts/resource-views/derive.ts",
    )) as typeof import("./resource-views/derive.ts");
    const scope = new AsyncLocalStorage<{ locale?: Locale; origin?: string }>();
    overwriteServerAsyncLocalStorage(scope);
    const files: WebsiteResourceManifest["views"]["files"] = [];
    const createdDirectories = new Set<string>();
    const translations = await Promise.all(
      translatedWebsiteLocales.map(async (language) => {
        const source = await readFile(path.join(translationDirectory, `${language}.json`), "utf8");
        const input = z.object({ dataset: DatasetSchema }).parse(JSON.parse(source));
        if (input.dataset.context.locale !== language) throw new Error(`资料语言不符：${language}`);
        return { language, ...input };
      }),
    );
    const translatedTagIds = translations.map(
      ({ dataset }) =>
        new Set(
          dataset.gameplayTags.tags.filter((tag) => tag.displayName?.trim()).map((tag) => tag.id),
        ),
    );
    const allDatasets = [dataset, ...translations.map((translation) => translation.dataset)];
    const complete = (kind: "furniture" | "neighborOutfit") => {
      const perLanguage = allDatasets.map(
        (data) =>
          new Set(
            data.catalog.items.flatMap((item) => {
              if (kind === "furniture" && item.kind === kind && item.furnitureType?.label)
                return [item.furnitureType.id];
              if (kind === "neighborOutfit" && item.kind === kind && item.slotName)
                return [item.slotId];
              return [];
            }),
          ),
      );
      return new Set([...perLanguage[0]].filter((id) => perLanguage.every((ids) => ids.has(id))));
    };
    const publicFurnitureTypeIds = complete("furniture");
    const publicSlotIds = complete("neighborOutfit");
    const publicTagIds = new Set(
      dataset.gameplayTags.tags
        .filter(
          (tag) => tag.displayName?.trim() && translatedTagIds.every((ids) => ids.has(tag.id)),
        )
        .map((tag) => tag.id),
    );

    async function writeViews(
      data: typeof dataset,
      locale: WebsiteViewLocale,
      index: ReturnType<typeof buildSearchIndex>,
    ) {
      const views = deriveWebsiteViews({
        dataset: data,
        imageIndex,
        videoInventory,
        searchIndex: index,
        publicTagIds,
        publicFurnitureTypeIds,
        publicSlotIds,
      });
      for (const [name, text] of encodeViewFiles(dataset, imageIndex, locale, views)) {
        const destination = path.join(directory, name);
        const parent = path.dirname(destination);
        if (!createdDirectories.has(parent)) {
          await mkdir(parent, { recursive: true });
          createdDirectories.add(parent);
        }
        const bytes = Buffer.from(text);
        await writeFile(destination, bytes);
        files.push({ path: name, ...fileDigest(bytes) });
      }
    }
    async function writeLanguage(data: typeof dataset, language: WebsiteViewLocale) {
      const index = buildSearchIndex(data);
      const datasetBytes = Buffer.from(JSON.stringify(data));
      const searchBytes = Buffer.from(JSON.stringify(index));
      await scope.run({ locale: language === "zh-CN" ? "zh-Hans" : language }, () =>
        writeViews(data, language, index),
      );
      await Promise.all([
        writeFile(path.join(directory, datasetFile(language)), datasetBytes),
        writeFile(path.join(directory, searchIndexFile(language)), searchBytes),
      ]);
      return { dataset: fileDigest(datasetBytes), searchIndex: fileDigest(searchBytes) };
    }
    const languages = WebsiteResourceManifestSchema.shape.languages.parse(
      Object.fromEntries(
        await Promise.all(
          allDatasets.map(async (data) => [
            data.context.locale,
            await writeLanguage(data, data.context.locale),
          ]),
        ),
      ),
    );
    files.sort((left, right) => (left.path < right.path ? -1 : left.path > right.path ? 1 : 0));
    const images = new Map(
      imageIndex.images.map(({ sha256, width, height, bytes }) => [
        sha256,
        { sha256, width, height, bytes },
      ]),
    );
    const inventory = [...images.values()].sort((left, right) =>
      left.sha256.localeCompare(right.sha256, "en"),
    );
    const inventoryBytes = Buffer.from(JSON.stringify(inventory));
    await writeFile(path.join(directory, WEBSITE_IMAGE_INVENTORY_FILE), inventoryBytes);
    const manifest: WebsiteResourceManifest = {
      formatVersion: WEBSITE_RESOURCE_FORMAT_VERSION,
      datasetId,
      locale,
      source: dataset.source,
      imageIndex: fileDigest(indexBytes),
      languages,
      views: {
        files,
        imageInventory: fileDigest(inventoryBytes),
        videoInventory: fileDigest(videoBytes),
      },
    };
    await writeFile(
      path.join(directory, WEBSITE_RESOURCE_MANIFEST_FILE),
      JSON.stringify(manifest, null, 2) + "\n",
    );
  } finally {
    try {
      await server?.close();
    } finally {
      await rm(workspace, { recursive: true, force: true });
    }
  }
}

if (import.meta.main) {
  const [, , directory, source, translations] = process.argv;
  if (!directory || !source || !translations) throw new Error("缺少网站资源目录或全量资料文件");
  await generateResourceViews(directory, source, translations);
}
