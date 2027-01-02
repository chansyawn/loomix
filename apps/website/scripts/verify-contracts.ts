import { loadWebsiteResources } from "@loomix/resources/website-resources";
import { releaseChecks, runReleaseChecks } from "./release-checks/index.ts";
import { localResourceConfig } from "@loomix/resources/resource-config";

const config = localResourceConfig();

const resources = await loadWebsiteResources(config.directory);
console.log(
  `检查本地网站资源：datasetId=${resources.manifest.datasetId}，formatVersion=${resources.manifest.formatVersion}，locale=${resources.manifest.locale}`,
);
await runReleaseChecks(resources, releaseChecks);
