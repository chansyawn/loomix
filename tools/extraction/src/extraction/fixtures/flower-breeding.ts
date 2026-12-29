import path from "node:path";
import { DATASET_FORMAT_VERSION } from "@loomix/schema/common";
import { flowerBreedingFile, parseFlowerBreeding } from "../external/flower-breeding.ts";
import { guideMediaFile } from "../videos/export.ts";
import { admissionsFile } from "../source/catalog/admissions.ts";
import { seasonCalendarFile } from "../external/season-calendar.ts";
import { starseaMapsFile } from "../external/starsea-maps.ts";
import { digest } from "../../workflow/hashing.ts";
import type { ExtractionIdentity } from "../../workflow/extraction-identity.ts";
import { writeJson } from "../../workflow/json.ts";
import { STAGE_MANIFEST_VERSION } from "../../workflow/manifest.ts";
import type { Manifest } from "../../workflow/manifest.ts";

export function emptyFlowerBreeding() {
  return parseFlowerBreeding(Buffer.from(JSON.stringify({ recipes: [] }, null, 2) + "\n"));
}

const emptyMaps = { regions: [], connections: [] };

export function freezeFlowerFixture(directory: string) {
  writeJson(path.join(directory, "source", guideMediaFile), []);
  writeJson(path.join(directory, "source", starseaMapsFile), emptyMaps);
  writeJson(path.join(directory, "source", seasonCalendarFile), { seasons: [] });
  writeJson(path.join(directory, "source", flowerBreedingFile), { recipes: [] });
  return emptyFlowerBreeding();
}

export function extractionIdentityFixture(
  inputs: Manifest["inputs"],
  {
    profileHash,
    implementation,
    tools,
  }: Pick<Manifest, "profileHash" | "implementation" | "tools">,
  sha256: string,
): ExtractionIdentity {
  return {
    stageManifestVersion: STAGE_MANIFEST_VERSION,
    formatVersion: DATASET_FORMAT_VERSION,
    environmentId: inputs.id,
    inputs: inputs.sha256,
    profileHash,
    implementation,
    tool: tools.animeStudio!,
    admissions: digest("{}\n"),
    external: [
      { path: `source/${flowerBreedingFile}`, sha256 },
      {
        path: `source/${starseaMapsFile}`,
        sha256: digest(JSON.stringify(emptyMaps, null, 2) + "\n"),
      },
      {
        path: `source/${seasonCalendarFile}`,
        sha256: digest(JSON.stringify({ seasons: [] }, null, 2) + "\n"),
      },
      { path: `source/${guideMediaFile}`, sha256: digest("[]\n") },
    ],
  };
}

export function freezeAdmissionsFixture(directory: string): void {
  writeJson(path.join(directory, "source", admissionsFile), {});
}
