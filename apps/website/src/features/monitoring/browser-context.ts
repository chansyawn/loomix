const sessionKey = "loomix.monitoring.session";

export function monitoringSessionId() {
  const fresh = globalThis.crypto?.randomUUID?.();
  if (!fresh) return;
  try {
    const saved = sessionStorage.getItem(sessionKey);
    if (saved && /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i.test(saved))
      return saved;
    sessionStorage.setItem(sessionKey, fresh);
  } catch {
    return fresh;
  }
  return fresh;
}

export function documentRay() {
  const [navigation] = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
  if (!navigation?.transferSize || navigation.responseStatus !== 200) return;
  return navigation.serverTiming?.find((entry) => entry.name === "cf-ray")?.description;
}
