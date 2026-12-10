export async function forEachResource<T>(values: readonly T[], visit: (value: T) => Promise<void>) {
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
    Array.from({ length: Math.min(8, values.length) }, worker),
  );
  for (const result of workers) if (result.status === "rejected") throw result.reason;
}
