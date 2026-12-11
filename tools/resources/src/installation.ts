import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { HashSchema } from "@loomix/schema/common";
import { z } from "zod";

export const activeResourcePackageFile = "active.json";
const activePackage = z.strictObject({ packageId: HashSchema });

export function installedResources(root: string) {
  const binding = path.join(root, activeResourcePackageFile);
  if (!existsSync(binding)) return { directory: root, resourceBaseUrl: "/resources/" };
  const { packageId } = activePackage.parse(JSON.parse(readFileSync(binding, "utf8")));
  return {
    packageId,
    directory: path.join(root, "releases", packageId),
    resourceBaseUrl: `/resources/releases/${packageId}/`,
  };
}
