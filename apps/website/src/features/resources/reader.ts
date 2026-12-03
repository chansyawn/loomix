import { notFound } from "@tanstack/react-router";
import { sharedImagePath } from "@loomix/schema/assets";
import { detailPage, pagePath, parseDetailId } from "@loomix/schema/website-resources";
import type { DetailName, PageKey, WebsiteResourceBinding } from "@loomix/schema/website-resources";
import { parsePage, type PageData } from "@loomix/schema/website-views/documents";

declare const __RESOURCE_BINDING__: WebsiteResourceBinding;
export const resourceBinding = __RESOURCE_BINDING__;
const resourceBase = import.meta.env.VITE_RESOURCE_BASE_URL;

export function resourceUrl(path: string): string {
  if (path.startsWith("assets/") && !resourceBase.startsWith("/"))
    return new URL(sharedImagePath(path), resourceBase).href;
  return `${resourceBase}${path}`;
}

const inFlight = new WeakMap<typeof fetch, Map<string, Promise<unknown>>>();

export function readPage<Key extends PageKey>(
  key: Key,
  request: typeof fetch = fetch,
): Promise<PageData<Key>> {
  const url = resourceUrl(pagePath(resourceBinding.locale, key));
  let pending = inFlight.get(request);
  if (!pending) {
    pending = new Map();
    inFlight.set(request, pending);
  }
  const current = pending.get(url);
  if (current) return current as Promise<PageData<Key>>;
  const load = Promise.resolve()
    .then(async () => {
      const response = await request(url);
      if (response.status === 404 && key.startsWith("details/")) throw notFound();
      if (!response.ok) throw new Error(`Unable to load ${key}: ${response.status}`);
      return parsePage(key, await response.json());
    })
    .finally(() => pending.delete(url));
  pending.set(url, load);
  return load;
}

export function readDetail<Name extends DetailName>(
  name: Name,
  rawId: string,
  request?: typeof fetch,
) {
  const id = parseDetailId(rawId);
  if (id === null) throw notFound();
  return readPage(detailPage(name, id), request);
}
