import { sharedAssetPath } from "@loomix/schema/assets";

export function resourceUrl(path: string): string {
  const resourceBase = import.meta.env.VITE_RESOURCE_BASE_URL;
  if (path.startsWith("assets/")) {
    const sharedPath = sharedAssetPath(path);
    if (!resourceBase.startsWith("/")) return new URL(sharedPath, resourceBase).href;
  }
  return `${resourceBase}${path}`;
}
