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
  validateJobs(jobs);
  const iterator = items[Symbol.iterator]();
  let failed = false;
  async function worker() {
    try {
      while (!failed) {
        const next = iterator.next();
        if (next.done) return;
        await visit(next.value);
      }
    } catch (error) {
      failed = true;
      throw error;
    }
  }
  const results = await Promise.allSettled(Array.from({ length: jobs }, worker));
  for (const result of results) if (result.status === "rejected") throw result.reason;
}
