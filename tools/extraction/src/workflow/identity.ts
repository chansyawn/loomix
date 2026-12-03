import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { profile } from "../profile.ts";
import { version, patchFile, runtimeIdentifier } from "../client/anime-studio/config.ts";
import { digest, inventory, filesWithin } from "./hashing.ts";
import { repoRoot } from "../paths.ts";

export const sourceRoot = fileURLToPath(new URL("../", import.meta.url));
export const profileHash = digest(profile);
export const toolIdentity = () => ({
  ...version,
  rid: runtimeIdentifier(process.platform, process.arch),
  patch: digest(fs.readFileSync(patchFile).toString()),
});
export async function implementationRevision(
  stage: "extraction" | "resource-package" = "extraction",
): Promise<string> {
  const packaging = stage === "resource-package";
  const sources = await inventory(
    sourceRoot,
    filesWithin(sourceRoot).filter(
      (file) =>
        !file.endsWith(".test.ts") &&
        !file.includes("/docs/") &&
        !file.includes("/fixtures/") &&
        (packaging || !file.startsWith("resource-package/")),
    ),
  );
  const contracts = await inventory(repoRoot, [
    "pnpm-lock.yaml",
    "tools/extraction/package.json",
    "packages/schema/package.json",
    ...filesWithin(path.join(repoRoot, "packages/schema/src"))
      .filter(
        (file) =>
          !file.endsWith(".test.ts") && (packaging || !file.startsWith("website-resources/")),
      )
      .map((file) => `packages/schema/src/${file}`),
  ]);
  return digest({
    sources,
    contracts,
    runtime: { node: process.version, platform: process.platform, architecture: process.arch },
  });
}
