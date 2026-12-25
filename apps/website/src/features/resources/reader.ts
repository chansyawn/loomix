import { sharedImagePath } from "@loomix/schema/assets";

const resourceBase = import.meta.env.VITE_RESOURCE_BASE_URL;
export function resourceUrl(path: string): string {
  if (path.startsWith("videos/") && !resourceBase.startsWith("/"))
    return new URL("/" + path, resourceBase).href;
  if (path.startsWith("assets/") && !resourceBase.startsWith("/"))
    return new URL(sharedImagePath(path), resourceBase).href;
  return `${resourceBase}${path}`;
}
