import { forEachConcurrent as runConcurrent } from "@loomix/resources/concurrency";

export const defaultExportJobs = 4;

export function validateJobs(jobs: number): number {
  if (!Number.isSafeInteger(jobs) || jobs < 1 || jobs > 32)
    throw new Error("--jobs must be an integer from 1 to 32");
  return jobs;
}

export async function forEachConcurrent<T>(
  items: Iterable<T>,
  jobs: number,
  visit: (item: T) => Promise<void>,
): Promise<void> {
  return runConcurrent(items, validateJobs(jobs), visit);
}
