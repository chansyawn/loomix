import { notFound } from "@tanstack/react-router";
import {
  decodeView,
  viewFile,
  type OmnidexTabDocument,
  type OmnidexTabPath,
  type ViewPath,
} from "@loomix/schema/website-resources";
import { readTracedResourceJson, traceResource } from "@/features/monitoring/trace-resource";
import { resourceUrl } from "./reader";

export function websiteResourceBinding() {
  return __WEBSITE_RESOURCE_BINDING__;
}
const documents = new Map<string, Promise<unknown>>();

export async function readWebsiteView<T>(
  viewPath: ViewPath,
  request: typeof fetch = fetch,
): Promise<T> {
  const binding = websiteResourceBinding();
  const url = resourceUrl(viewFile(binding.locale, viewPath));
  const cached = request === fetch ? documents.get(url) : undefined;
  if (cached) return (await cached) as T;
  const kind = viewPath.startsWith("details/")
    ? viewPath.slice(0, viewPath.lastIndexOf("/"))
    : viewPath;
  const pending = traceResource(kind, async (trace) => {
    const response = await request(url);
    if (response.status === 404 && viewPath.startsWith("details/")) throw notFound();
    if (!response.ok) throw new Error(`无法加载网站资料 ${viewPath}：${response.status}`);
    return decodeView(await readTracedResourceJson(response, trace), binding.locale, viewPath).data;
  });
  if (request === fetch) documents.set(url, pending);
  try {
    return (await pending) as T;
  } catch (error) {
    if (documents.get(url) === pending) documents.delete(url);
    throw error;
  }
}

export function readOmnidexTab<Path extends OmnidexTabPath>(
  path: Path,
): Promise<OmnidexTabDocument<Path>> {
  return readWebsiteView<OmnidexTabDocument<Path>>(path);
}
