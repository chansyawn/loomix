import { expect, test, vi } from "vite-plus/test";
import { isNotFound } from "@tanstack/react-router";
import { WEBSITE_RESOURCE_FORMAT_VERSION } from "@loomix/schema/website-resources";
import { traceResource } from "@/features/monitoring/trace-resource";
import { getLocale, overwriteGetLocale } from "@/paraglide/runtime.js";
import { readWebsiteView } from "./views";

vi.mock("@/features/monitoring/trace-resource", { spy: true });

function detail(id: number, locale = "zh-CN") {
  const record = { id, name: `${locale}-${id}` };
  return {
    viewPath: `omnidex/details/${id}`,
    data: {
      id,
      entry: { ...record, category: "miscellaneous" },
      model: {
        category: "miscellaneous",
        detail: {},
        memberRelations: { groups: [], counterparts: [], sourceSeeds: [] },
      },
      overview: { memberships: [], otherTags: [], ingredientTags: [] },
    },
  };
}

function shard(locale: string, entries: ReturnType<typeof detail>[]) {
  return Response.json({
    locale,
    formatVersion: WEBSITE_RESOURCE_FORMAT_VERSION,
    images: [],
    entries,
  });
}

test("同片并发读取共享请求，缺失 ID 不影响其他条目，切换语言独立加载", async () => {
  const original = getLocale;
  const request = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(shard("zh-CN", [detail(1), detail(10)]))
    .mockResolvedValueOnce(shard("ja", [detail(1, "ja"), detail(10, "ja")]));
  vi.stubGlobal("fetch", request);
  try {
    const entries = await Promise.all([
      readWebsiteView("omnidex/details/10"),
      readWebsiteView("omnidex/details/1"),
    ]);
    expect(entries).toEqual([detail(10).data, detail(1).data]);
    await expect(readWebsiteView("omnidex/details/9")).rejects.toSatisfy(isNotFound);
    await expect(readWebsiteView("omnidex/details/10")).resolves.toEqual(detail(10).data);
    expect(request).toHaveBeenCalledOnce();
    expect(request).toHaveBeenCalledWith(
      expect.stringMatching(/zh-CN\/omnidex\/details\/1\.json$/),
    );

    overwriteGetLocale(() => "ja");
    await expect(readWebsiteView("omnidex/details/10")).resolves.toEqual(detail(10, "ja").data);
    expect(request).toHaveBeenCalledTimes(2);
    expect(request).toHaveBeenLastCalledWith(
      expect.stringMatching(/ja\/omnidex\/details\/1\.json$/),
    );
  } finally {
    overwriteGetLocale(original);
    vi.unstubAllGlobals();
  }
});

test("分片 404 或目标正文损坏后可重试，只解码请求的条目", async () => {
  const original = getLocale;
  const first = detail(1, "en");
  const next = detail(10, "en");
  const request = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(new Response(null, { status: 404 }))
    .mockResolvedValueOnce(shard("en", [first, { ...next, data: first.data }]))
    .mockResolvedValueOnce(shard("en", [first, next]));
  vi.stubGlobal("fetch", request);
  try {
    overwriteGetLocale(() => "en");
    await expect(readWebsiteView("omnidex/details/10")).rejects.toThrow("404");
    await expect(readWebsiteView("omnidex/details/1")).resolves.toEqual(first.data);
    await expect(readWebsiteView("omnidex/details/10")).rejects.toThrow("条目 ID 不符");
    expect(request).toHaveBeenCalledTimes(2);
    await expect(readWebsiteView("omnidex/details/10")).resolves.toEqual(next.data);
    expect(request).toHaveBeenCalledTimes(3);
  } finally {
    overwriteGetLocale(original);
    vi.unstubAllGlobals();
  }
});

test("并发读取共享派生文档请求，失败后重试并记录实际计时阶段", async () => {
  const loads: { kind: string; stages: string[]; bytes: number[] }[] = [];
  vi.mocked(traceResource).mockImplementation(async (kind, load) => {
    const stages: string[] = [];
    const bytes: number[] = [];
    loads.push({ kind, stages, bytes });
    return load({
      setResponse: () => undefined,
      nextStage: (stage) => stages.push(stage),
      setBodyBytes: (size) => bytes.push(size),
      finish: () => undefined,
    });
  });
  const viewPath = "vignettes/index";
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
