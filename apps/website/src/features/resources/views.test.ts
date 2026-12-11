import { expect, test, vi } from "vite-plus/test";
import { WEBSITE_RESOURCE_FORMAT_VERSION } from "@loomix/schema/website-resources";
import { traceResource } from "@/features/monitoring/trace-resource";
import { readWebsiteView } from "./views";

vi.mock("@/features/monitoring/trace-resource", { spy: true });

test("并发读取共享派生文档请求，失败后重试并记录实际计时阶段", async () => {
  const loads: { kind: string; stages: string[]; bytes: number[] }[] = [];
  vi.mocked(traceResource).mockImplementation(async (kind, load) => {
    const stages: string[] = [];
    const bytes: number[] = [];
    loads.push({ kind, stages, bytes });
    return load({
      nextStage: (stage) => stages.push(stage),
      setBodyBytes: (size) => bytes.push(size),
      finish: () => undefined,
    });
  });
  const viewPath = "lists/vignettes";
  const valid = JSON.stringify({
    viewPath,
    locale: "zh-CN",
    formatVersion: WEBSITE_RESOURCE_FORMAT_VERSION,
    images: [],
    data: [],
  });
  const request = vi.fn<typeof fetch>(async () => new Response(valid));
  request.mockResolvedValueOnce(new Response("{"));
  vi.stubGlobal("fetch", request);

  try {
    const rejected = await Promise.allSettled([
      readWebsiteView(viewPath),
      readWebsiteView(viewPath),
    ]);
    expect(rejected.map(({ status }) => status)).toEqual(["rejected", "rejected"]);

    const [first, second] = await Promise.all([
      readWebsiteView(viewPath),
      readWebsiteView(viewPath),
    ]);
    expect(first).toEqual([]);
    expect(first).toBe(second);
    expect(request).toHaveBeenCalledTimes(2);
    expect(loads).toEqual([
      { kind: viewPath, stages: ["body", "json"], bytes: [1] },
      { kind: viewPath, stages: ["body", "json", "parse"], bytes: [valid.length] },
    ]);
  } finally {
    vi.unstubAllGlobals();
    vi.mocked(traceResource).mockRestore();
  }
});
