import { getLocale } from "@/paraglide/runtime.js";
import { notFound } from "@tanstack/react-router";
import {
  decodeView,
  isDetailViewPath,
  viewFile,
  type OmnidexTabDocument,
  type OmnidexTabPath,
  type ViewPath,
} from "@loomix/schema/website-resources";
import { readResourceJson } from "./read-json";

export function websiteResourceBinding() {
  return __WEBSITE_RESOURCE_BINDING__;
}
export function currentResourceLocale() {
  const locale = getLocale();
  return locale === "zh-Hans" ? websiteResourceBinding().locale : locale;
}
export function readWebsiteView<T>(viewPath: ViewPath, request: typeof fetch = fetch): Promise<T> {
  const locale = currentResourceLocale();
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
