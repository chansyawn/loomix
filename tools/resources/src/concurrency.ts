export async function forEachConcurrent<T>(
  items: Iterable<T>,
  concurrency: number,
  visit: (value: T) => Promise<void>,
): Promise<void> {
  if (!Number.isSafeInteger(concurrency) || concurrency < 1)
    throw new RangeError("Concurrency must be a positive integer");

  const pending = items[Symbol.iterator]();
  let stopped = false;
  async function worker() {
    try {
      while (!stopped) {
        const next = pending.next();
        if (next.done) return;
        await visit(next.value);
      }
    } catch (error) {
      stopped = true;
      throw error;
    }
  }

  const workerCount = Array.isArray(items) ? Math.min(concurrency, items.length) : concurrency;
  const workers = await Promise.allSettled(Array.from({ length: workerCount }, worker));
  for (const result of workers) if (result.status === "rejected") throw result.reason;
}
