export async function forEachResource<T>(
  values: readonly T[],
  visit: (value: T) => Promise<void>,
  concurrency = 8,
) {
  const pending = values.values();
  let stopped = false;
  async function worker() {
    while (!stopped) {
      const next = pending.next();
      if (next.done) return;
      try {
        await visit(next.value);
      } catch (error) {
        stopped = true;
        throw error;
      }
    }
  }
  const workers = await Promise.allSettled(
    Array.from({ length: Math.min(concurrency, values.length) }, worker),
  );
  for (const result of workers) if (result.status === "rejected") throw result.reason;
}
