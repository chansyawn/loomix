import { getLocale } from "@/paraglide/runtime.js";
import { notFound } from "@tanstack/react-router";
import {
  decodeView,
  findOmnidexShard,
  isDetailViewPath,
  omnidexDetailId,
  parseOmnidexShard,
  viewFile,
  type OmnidexTabDocument,
  type OmnidexTabPath,
  type ViewPath,
  type WebsiteViewLocale,
} from "@loomix/schema/website-resources";
import { invalidateResourceJson, readResourceJson } from "./read-json";

export function websiteResourceBinding() {
  return __WEBSITE_RESOURCE_BINDING__;
}
export function currentResourceLocale() {
  const locale = getLocale();
  return locale === "zh-Hans" ? websiteResourceBinding().locale : locale;
}

async function readOmnidexDetail<T>(locale: WebsiteViewLocale, id: number, request: typeof fetch) {
  const start = findOmnidexShard(websiteResourceBinding().omnidexShardStarts[locale], id);
  if (start === undefined) throw notFound();
  const path = viewFile(locale, `omnidex/details/${start}`);
  const pending = readResourceJson(
    {
      path,
      kind: "omnidex/details",
      decode: (input) => parseOmnidexShard(input, locale, start),
      httpError: (status) => new Error(`无法加载万象收藏分片 ${path}：${status}`),
    },
    request,
  );
  const shard = await pending;
  if (!shard.has(id)) throw notFound();
  try {
    return decodeView(shard.get(id), locale, `omnidex/details/${id}`).data as T;
  } catch (error) {
    invalidateResourceJson(path, pending);
    throw error;
  }
}

export function readWebsiteView<T>(viewPath: ViewPath, request: typeof fetch = fetch): Promise<T> {
  const locale = currentResourceLocale();
  const id = omnidexDetailId(viewPath);
  if (id !== null) return readOmnidexDetail<T>(locale, id, request);
  const isDetail = isDetailViewPath(viewPath);
  return readResourceJson(
    {
      path: viewFile(locale, viewPath),
      kind: isDetail ? viewPath.slice(0, viewPath.lastIndexOf("/")) : viewPath,
      decode: (input) => decodeView(input, locale, viewPath).data as T,
      httpError: (status) =>
        status === 404 && isDetail
          ? notFound()
          : new Error(`无法加载网站资料 ${viewPath}：${status}`),
    },
    request,
  );
}

export function readOmnidexTab<Path extends OmnidexTabPath>(
  path: Path,
): Promise<OmnidexTabDocument<Path>> {
  return readWebsiteView<OmnidexTabDocument<Path>>(path);
}
