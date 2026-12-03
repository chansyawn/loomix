import { validateWebsiteResources } from "@loomix/resources/website-resources";
import { resolveResourceConfig } from "./resource-config.ts";

const config = resolveResourceConfig("development");
if (config.source !== "local") {
  throw new Error(
    "发布契约检查需要本地资源；请检查 VITE_RESOURCE_BASE_URL，或运行 vp run website#verify-release 检查已发布版本。",
  );
}

const { manifest, documents, imageFiles } = await validateWebsiteResources(config.directory);
console.log(
  `本地资源校验通过：${manifest.datasetId}，${documents.length} 份 JSON，${imageFiles.length} 张图片`,
);
