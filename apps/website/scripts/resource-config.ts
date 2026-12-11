import { installedResources } from "@loomix/resources/website-resources";
import {
  WEBSITE_RESOURCE_MANIFEST_FILE,
  LocalWebsiteResourceManifestSchema,
  type PublishedWebsiteResourceManifest,
} from "@loomix/schema/website-resources";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadEnv } from "vite-plus";
import { parseReleaseBase } from "@loomix/resources/release";
import {
  parseResourceAddressConfig,
  resourceAddressConfigPath,
  type ViewBinding,
} from "./resource-address-config.ts";

export const websiteRoot = fileURLToPath(new URL("../", import.meta.url));
export const repoRoot = path.resolve(websiteRoot, "../..");
export const defaultLocalResourcesPath = "resources/website";
export type ResourceConfig =
  | {
      source: "local";
      directory: string;
      resourceBaseUrl: string;
      packageId?: string;
      resourceRoot?: string;
    }
  | { source: "remote"; resourceBaseUrl: string; views: ViewBinding };

export function resolveResourceConfig(mode: string, root: string = websiteRoot): ResourceConfig {
  const repository = path.resolve(root, "../..");
  const env = loadEnv(mode, repository, "VITE_");
  let value = env.VITE_RESOURCE_BASE_URL;
  if (value === undefined) {
    if (mode === "development" || mode === "test") {
      value = defaultLocalResourcesPath;
    } else {
      const config = parseResourceAddressConfig(
        JSON.parse(readFileSync(resourceAddressConfigPath(root), "utf8")),
      );
      return { source: "remote", ...config };
    }
  }
  if (/^https:\/\//i.test(value)) {
    const resourceBaseUrl = parseReleaseBase(value).href;
    const bindingFile = resourceAddressConfigPath(root);
    const config = parseResourceAddressConfig(JSON.parse(readFileSync(bindingFile, "utf8")));
    if (config.resourceBaseUrl !== resourceBaseUrl)
      throw new Error("远程资源覆盖值须与 resource-address.json 的派生资料绑定一致");
    return { source: "remote", ...config };
  }
  if (
    !value.trim() ||
    value !== value.trim() ||
    value.includes("\0") ||
    path.posix.isAbsolute(value) ||
    path.win32.isAbsolute(value) ||
    /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(value)
  ) {
    throw new Error(
      "Resource base must be a repository-relative directory or an HTTPS release URL.",
    );
  }
  const directory = path.resolve(repository, value);
  const installed = installedResources(directory);
  return { source: "local", ...installed, ...(installed.packageId && { resourceRoot: directory }) };
}

export function requireRemoteResources(config: ResourceConfig): string {
  if (config.source === "local") {
    throw new Error(
      "Deployment requires a published remote resource release. Unset the local VITE_RESOURCE_BASE_URL override or select an HTTPS release URL.",
    );
  }
  return config.resourceBaseUrl;
}

export function localViewBinding(directory: string): ViewBinding {
  const file = path.join(directory, WEBSITE_RESOURCE_MANIFEST_FILE);
  if (!existsSync(file)) throw new Error(`缺少本地网站资源清单，请先安装资源包：${file}`);
  const manifest = LocalWebsiteResourceManifestSchema.parse(JSON.parse(readFileSync(file, "utf8")));
  if (!manifest.views) throw new Error(`本地资源包缺少派生资料，请重新打包并安装：${file}`);
  return bindingFromManifest({ ...manifest, views: manifest.views });
}

export function bindingFromManifest(
  manifest: Pick<PublishedWebsiteResourceManifest, "locale" | "source" | "views">,
): ViewBinding {
  return {
    formatVersion: manifest.views.formatVersion,
    locale: manifest.locale,
    gameVersion: manifest.source.gameVersion,
  };
}
