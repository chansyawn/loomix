import {
  getActiveSpan,
  isEnabled,
  startInactiveSpan,
  startNewTrace,
} from "@sentry/tanstackstart-react";
import { createIsomorphicFn } from "@tanstack/react-start";

type ResourceStage = "fetch" | "body" | "json" | "parse";
type ResourceOutcome = "ok" | "error";
const failures = new WeakMap<Error, Record<string, string | number | boolean>>();

export function resourceFailure(error: unknown) {
  return error instanceof Error ? failures.get(error) : undefined;
}

export function resourceFailureGroup(error: unknown) {
  const context = resourceFailure(error);
  const stage = context?.["resource.failed_stage"];
  if (
    stage === "fetch" &&
    error instanceof TypeError &&
    context?.["http.status_code"] === undefined
  )
    return "fetch";
  if (stage === "body" && error instanceof TypeError) return "body";
  if (stage === "json" && error instanceof SyntaxError && context?.["resource.body_bytes"] === 0)
    return "empty-json";
}

export function markResourcePhase(error: unknown, phase: "hydration" | "preload" | "navigation") {
  const context = resourceFailure(error);
  if (context) context["resource.phase"] ??= phase;
}

function startResourceTrace(kind: string) {
  if (!isEnabled()) return;

  const parentSpan = getActiveSpan();
  const start = performance.now();
  const attributes: Record<string, string | number> = { "resource.kind": kind };
  let response: Response | undefined;
  let stage: ResourceStage = "fetch";
  let stageStart = start;

  return {
    setResponse(value: Response) {
      response = value;
    },
    nextStage(next: ResourceStage) {
      const now = performance.now();
      attributes[`resource.${stage}_ms`] = now - stageStart;
      stage = next;
      stageStart = now;
    },
    setBodyBytes(bytes: number) {
      attributes["resource.body_bytes"] = bytes;
    },
    finish(outcome: ResourceOutcome, error?: unknown) {
      const end = performance.now();
      attributes[`resource.${stage}_ms`] = end - stageStart;
      attributes["resource.outcome"] = outcome;
      if (outcome === "error") attributes["resource.failed_stage"] = stage;
      if (error instanceof Error) {
        const ray = response?.headers.get("CF-Ray");
        const contentType = response?.headers.get("Content-Type");
        failures.set(error, {
          ...attributes,
          "resource.duration_ms": end - start,
          "network.online": navigator.onLine,
          "document.visibility_state": document.visibilityState,
          ...(response && { "http.status_code": response.status }),
          ...(contentType && { "http.content_type": contentType }),
          ...(ray && { "cloudflare.response_ray": ray }),
        });
      }

      // 读取可能跨越路由切换，完成时再按实际起止时间补记 span。
      const report = () => {
        const span = startInactiveSpan({
          name: `Load ${kind}`,
          op: "resource.load",
          attributes,
          parentSpan: parentSpan ?? null,
          startTime: (performance.timeOrigin + start) / 1000,
        });
        if (outcome === "error") span.setStatus({ code: 2 });
        span.end((performance.timeOrigin + end) / 1000);
      };
      if (parentSpan) report();
      else startNewTrace(report);
    },
  };
}

type ResourceLoader<T> = (trace: ReturnType<typeof startResourceTrace>) => Promise<T>;

export async function traceBrowserResource<T>(kind: string, load: ResourceLoader<T>): Promise<T> {
  const trace = startResourceTrace(kind);
  if (!trace) return load(undefined);
  let value: T;
  try {
    value = await load(trace);
  } catch (error) {
    trace.finish("error", error);
    throw error;
  }
  trace.finish("ok");
  return value;
}

async function traceServerResource<T>(_kind: string, load: ResourceLoader<T>) {
  return load(undefined);
}

export const traceResource = createIsomorphicFn()
  .client(() => traceBrowserResource)
  .server(() => traceServerResource)();

export async function readTracedResourceJson(
  response: Response,
  trace: ReturnType<typeof startResourceTrace>,
): Promise<unknown> {
  if (!trace) return response.json();
  trace.nextStage("body");
  const bytes = await response.arrayBuffer();
  trace.setBodyBytes(bytes.byteLength);
  trace.nextStage("json");
  const input: unknown = JSON.parse(new TextDecoder().decode(bytes));
  trace.nextStage("parse");
  return input;
}
