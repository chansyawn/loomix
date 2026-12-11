import {
  getActiveSpan,
  isEnabled,
  startInactiveSpan,
  startNewTrace,
} from "@sentry/tanstackstart-react";
import { createIsomorphicFn } from "@tanstack/react-start";

type ResourceStage = "fetch" | "body" | "json" | "parse";
type ResourceOutcome = "ok" | "error";

function startResourceTrace(kind: string) {
  if (!isEnabled()) return;

  const parentSpan = getActiveSpan();
  const start = performance.now();
  const attributes: Record<string, string | number> = { "resource.kind": kind };
  let stage: ResourceStage = "fetch";
  let stageStart = start;

  return {
    nextStage(next: ResourceStage) {
      const now = performance.now();
      attributes[`resource.${stage}_ms`] = now - stageStart;
      stage = next;
      stageStart = now;
    },
    setBodyBytes(bytes: number) {
      attributes["resource.body_bytes"] = bytes;
    },
    finish(outcome: ResourceOutcome) {
      const end = performance.now();
      attributes[`resource.${stage}_ms`] = end - stageStart;
      attributes["resource.outcome"] = outcome;
      if (outcome === "error") attributes["resource.failed_stage"] = stage;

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

const createResourceTrace = createIsomorphicFn()
  .client(startResourceTrace)
  .server(() => undefined);

export async function traceResource<T>(
  kind: string,
  load: (trace: ReturnType<typeof startResourceTrace>) => Promise<T>,
): Promise<T> {
  const trace = createResourceTrace(kind);
  if (!trace) return load(undefined);
  let outcome: ResourceOutcome = "error";
  try {
    const value = await load(trace);
    outcome = "ok";
    return value;
  } finally {
    trace.finish(outcome);
  }
}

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
