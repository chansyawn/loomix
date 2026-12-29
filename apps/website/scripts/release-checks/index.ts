import { allTagFilterCheck } from "./checks/tag-filter/all.ts";
import { ingredientTagFilterCheck } from "./checks/tag-filter/ingredients.ts";
import type { ReleaseCheck } from "./types.ts";
import { seasonCheck } from "./checks/seasons.ts";
import { breedingCheck } from "./checks/breeding.ts";
import { handbookCheck } from "./checks/handbook.ts";
import { searchCheck } from "./checks/search.ts";

export const releaseChecks: readonly ReleaseCheck[] = [
  allTagFilterCheck,
  ingredientTagFilterCheck,
  searchCheck,
  seasonCheck,
  handbookCheck,
  breedingCheck,
];

export {
  assertReleaseChecks,
  collectReleaseChecks,
  reportReleaseChecks,
  runReleaseChecks,
} from "./run.ts";
export type { ReleaseCheckOutcome } from "./run.ts";
export type { ReleaseCheck, ReleaseCheckIssue, ReleaseCheckResult } from "./types.ts";
