import { notFound } from "@tanstack/react-router";
import { decodeView, viewFile, type ViewPath } from "@loomix/schema/website-resources";
import { resourceUrl } from "./reader";

export const websiteViews = typeof __WEBSITE_VIEWS__ === "undefined" ? null : __WEBSITE_VIEWS__;
const documents = new Map<string, Promise<unknown>>();

export async function readWebsiteView<T>(
  kind: ViewPath,
  request: typeof fetch = fetch,
): Promise<T> {
  if (!websiteViews) throw new Error("网站资料文档未配置");
  const locale = websiteViews.locale;
  const url = resourceUrl(viewFile(locale, kind));
  const cached = request === fetch ? documents.get(url) : undefined;
  if (cached) return (await cached) as T;
  const pending = (async () => {
    const response = await request(url);
    if (response.status === 404 && kind.startsWith("details/")) throw notFound();
    if (!response.ok) throw new Error(`无法加载网站资料 ${kind}：${response.status}`);
    return decodeView(await response.json(), locale, kind).data;
  })();
  if (request === fetch) documents.set(url, pending);
  try {
    return (await pending) as T;
  } catch (error) {
    if (documents.get(url) === pending) documents.delete(url);
    throw error;
  }
}
