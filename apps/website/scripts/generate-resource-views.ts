import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";
import { z } from "zod";
import { DatasetSchema, parseDataset } from "@loomix/schema/dataset";
import { parseImageIndex } from "@loomix/schema/assets";
import {
  buildSearchIndex,
  createViewEncoder,
  viewFile,
  datasetFile,
  WEBSITE_IMAGE_INDEX_FILE,
  translatedWebsiteLocales,
  searchIndexFile,
  type WebsiteViewLocale,
  WEBSITE_IMAGE_INVENTORY_FILE,
  WEBSITE_RESOURCE_MANIFEST_FILE,
  WEBSITE_RESOURCE_FORMAT_VERSION,
  websiteViewPaths,
  type WebsiteResourceManifest,
} from "@loomix/schema/website-resources";

function fileDigest(bytes: Buffer) {
  return { sha256: createHash("sha256").update(bytes).digest("hex"), bytes: bytes.length };
}

export async function generateResourceViews(
  directory: string,
  source: string,
  translationDirectory?: string,
) {
  const [sourceBytes, indexBytes] = await Promise.all([
    readFile(source),
    readFile(path.join(directory, WEBSITE_IMAGE_INDEX_FILE)),
  ]);
  const dataset = parseDataset(JSON.parse(sourceBytes.toString("utf8")));
  const imageIndex = parseImageIndex(JSON.parse(indexBytes.toString("utf8")));
  const { datasetId, locale } = dataset.context;
  const website = fileURLToPath(new URL("../", import.meta.url));
  const server = await createServer({
    root: website,
    configFile: false,
    envDir: false,
    server: { middlewareMode: true, watch: null, ws: false },
    resolve: { tsconfigPaths: true },
  });
  try {
    const { deriveWebsiteViews } = (await server.ssrLoadModule(
      "/scripts/resource-views/derive.ts",
    )) as typeof import("./resource-views/derive.ts");
    const files: WebsiteResourceManifest["views"]["files"] = [];
    const createdDirectories = new Set<string>();
    const translations = translationDirectory
      ? await Promise.all(
          translatedWebsiteLocales.map(async (language) => {
            const source = await readFile(
              path.join(translationDirectory, `${language}.json`),
              "utf8",
            );
            const input = z.object({ dataset: DatasetSchema }).parse(JSON.parse(source));
            return { language, ...input };
          }),
        )
      : [];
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
      const encode = createViewEncoder(imageIndex, locale);
      const expected = new Set(websiteViewPaths(dataset));
      for (const [kind, value] of deriveWebsiteViews({
        dataset: data,
        imageIndex,
        searchIndex: index,
        publicTagIds,
        publicFurnitureTypeIds,
        publicSlotIds,
      })) {
        if (!expected.delete(kind)) throw new Error(`重复或无效的网站资料：${kind}`);
        const name = viewFile(locale, kind);
        const destination = path.join(directory, name);
        const parent = path.dirname(destination);
        if (!createdDirectories.has(parent)) {
          await mkdir(parent, { recursive: true });
          createdDirectories.add(parent);
        }
        const bytes = Buffer.from(JSON.stringify(encode(kind, value)));
        await writeFile(destination, bytes);
        files.push({ path: name, ...fileDigest(bytes) });
      }
      if (expected.size) throw new Error(`未生成网站资料：${[...expected].slice(0, 5).join(", ")}`);
    }
    async function writeLanguage(data: typeof dataset, language: WebsiteViewLocale) {
      const index = buildSearchIndex(data);
      const datasetBytes = Buffer.from(
        JSON.stringify({ ...data, context: { ...data.context, locale: language } }),
      );
      const searchBytes = Buffer.from(JSON.stringify(index));
      await writeViews(data, language, index);
      await Promise.all([
        writeFile(path.join(directory, datasetFile(language)), datasetBytes),
        writeFile(path.join(directory, searchIndexFile(language)), searchBytes),
      ]);
      return { dataset: fileDigest(datasetBytes), searchIndex: fileDigest(searchBytes) };
    }
    const languages: WebsiteResourceManifest["languages"] = {
      [locale]: await writeLanguage(dataset, locale),
    };
    await Promise.all(
      translations.map(async ({ language, dataset }) => {
        languages[language] = await writeLanguage(dataset, language);
      }),
    );
    const orderedLanguages = Object.fromEntries(
      [locale, ...translatedWebsiteLocales].flatMap((language) => {
        const files = languages[language];
        return files ? [[language, files]] : [];
      }),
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
      languages: orderedLanguages,
      views: { files, imageInventory: fileDigest(inventoryBytes) },
    };
    await writeFile(
      path.join(directory, WEBSITE_RESOURCE_MANIFEST_FILE),
      JSON.stringify(manifest, null, 2) + "\n",
    );
  } finally {
    await server.close();
  }
}

if (import.meta.main) {
  const [, , directory, source, translations] = process.argv;
  if (!directory || !source) throw new Error("缺少网站资源目录或全量资料文件");
  await generateResourceViews(directory, source, translations);
}
