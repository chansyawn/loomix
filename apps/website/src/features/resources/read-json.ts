import { readTracedResourceJson, traceResource } from "@/features/monitoring/trace-resource";
import { resourceUrl } from "./reader";
import { createIsomorphicFn } from "@tanstack/react-start";
import { getRequestUrl } from "@tanstack/react-start/server";

const documents =
  import.meta.env.SSR && !import.meta.env.TEST ? undefined : new Map<string, Promise<unknown>>();
const requestUrl = createIsomorphicFn()
  .client((url: string) => url)
  .server((url: string) =>
    url.startsWith("/") && !import.meta.env.TEST ? new URL(url, getRequestUrl()).href : url,
  );

export function invalidateResourceJson(path: string, pending: Promise<unknown>) {
  const url = resourceUrl(path);
  if (documents?.get(url) === pending) documents.delete(url);
}

export function readResourceJson<T>(
  {
    path,
    kind,
    decode,
    httpError,
  }: {
    path: string;
    kind: string;
    decode: (input: unknown) => T;
    httpError: (status: number) => unknown;
  },
  request: typeof fetch,
): Promise<T> {
  const url = resourceUrl(path);
  const cache = request === fetch ? documents : undefined;
  const cached = cache?.get(url);
  if (cached) return cached as Promise<T>;

  const pending = traceResource(kind, async (trace) => {
    const response = await request(requestUrl(url));
    trace?.setResponse(response);
    if (!response.ok) throw httpError(response.status);
    return decode(await readTracedResourceJson(response, trace));
  }).catch((error: unknown) => {
    cache?.delete(url);
    throw error;
  });
  cache?.set(url, pending);
  return pending;
}
