import path from "node:path";
import { repoRoot } from "../paths.ts";
import { digest, filesWithin, inventory } from "../workflow/hashing.ts";
import { implementationRevision } from "../workflow/identity.ts";

export async function resourcePackageRevision(): Promise<string> {
  const views = await inventory(repoRoot, [
    "apps/website/package.json",
    "apps/website/tsconfig.json",
    "apps/website/scripts/generate-resource-views.ts",
    ...filesWithin(path.join(repoRoot, "apps/website/scripts/resource-views")).map(
      (file) => `apps/website/scripts/resource-views/${file}`,
    ),
    ...filesWithin(path.join(repoRoot, "apps/website/src/features"))
      .filter((file) => /\.tsx?$/.test(file) && !file.endsWith(".test.ts"))
      .map((file) => `apps/website/src/features/${file}`),
  ]);
  return digest({ extraction: await implementationRevision(), views });
}
