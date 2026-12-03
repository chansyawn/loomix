import type { Dataset } from "@loomix/schema/dataset";
import type { SearchRecord } from "@loomix/schema/website-resources";

export interface ProjectionInput {
  dataset: Dataset;
  searchIndex: SearchRecord[];
}

export interface ReleaseCheckIssue {
  message: string;
  path?: string;
}

export interface ReleaseCheckResult {
  summary?: string;
  issues: readonly ReleaseCheckIssue[];
}

export interface ReleaseCheck {
  id: string;
  run(resources: ProjectionInput): ReleaseCheckResult | Promise<ReleaseCheckResult>;
}
