import {
  WEBSITE_RESOURCE_MANIFEST_FILE,
  WebsiteResourceManifestSchema,
} from "@loomix/schema/website-resources";
import { expect, test, vi } from "vite-plus/test";
import { parseCatalog } from "@loomix/schema/catalog";
import { parseImageIndex } from "@loomix/schema/assets";
import { parseStarsea } from "@loomix/schema/starsea";
import { catalogFixture, fixtureRequest } from "@/features/omnidex/data/fixture";
import { traceResource } from "@/features/monitoring/trace-resource";
import { createResourceReader } from "./reader";

vi.mock("@/features/monitoring/trace-resource", { spy: true });

const url = (input: Parameters<typeof fetch>[0]) =>
  input instanceof Request ? input.url : input.toString();

test("a resource reader shares one manifest and uses its injected transport for all documents", async () => {
  const request = vi.fn(fixtureRequest(catalogFixture()));
  const read = createResourceReader(request);
  const [, , starsea] = await Promise.all([
    read("catalog", parseCatalog),
    read("image-index", parseImageIndex),
    read("starsea", parseStarsea),
  ]);
  expect(starsea.regions).toEqual([]);
  expect(
    request.mock.calls.filter(([input]) => url(input).endsWith(WEBSITE_RESOURCE_MANIFEST_FILE)),
  ).toHaveLength(1);
  expect(request).toHaveBeenCalledTimes(4);
});

test("modified document bytes fail before domain parsing", async () => {
  const original = fixtureRequest(catalogFixture());
  const request: typeof fetch = async (input, init) =>
    url(input).endsWith("catalog.json") ? new Response("{}") : original(input, init);
  const parse = vi.fn(parseCatalog);
  await expect(createResourceReader(request)("catalog", parse)).rejects.toThrow(
    "integrity mismatch",
  );
  expect(parse).not.toHaveBeenCalled();
});

test("并发读取共享资源计时，失败后重新读取并记录实际阶段", async () => {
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

  try {
    const serve = fixtureRequest(catalogFixture());
    let fail = true;
    const request: typeof fetch = async (input, init) =>
      url(input).endsWith("catalog.json") && fail ? new Response("{}") : serve(input, init);
    const read = createResourceReader(request);
    const cache = new Map<string, Promise<ReturnType<typeof parseCatalog>>>();
    const rejected = await Promise.allSettled([
      read("catalog", parseCatalog, cache),
      read("catalog", parseCatalog, cache),
    ]);
    expect(rejected.map(({ status }) => status)).toEqual(["rejected", "rejected"]);

    fail = false;
    const [first, second] = await Promise.all([
      read("catalog", parseCatalog, cache),
      read("catalog", parseCatalog, cache),
    ]);
    expect(first).toBe(second);
    expect(loads).toEqual([
      { kind: "manifest", stages: ["body_json", "parse"], bytes: [] },
      { kind: "catalog", stages: ["body", "integrity"], bytes: [2] },
      {
        kind: "catalog",
        stages: ["body", "integrity", "json", "parse"],
        bytes: [expect.any(Number)],
      },
    ]);
  } finally {
    vi.mocked(traceResource).mockReset();
  }
});

test("读取网站资源清单时拒绝旧格式", async () => {
  const original = fixtureRequest(catalogFixture());
  const request: typeof fetch = async (input, init) => {
    const response = await original(input, init);
    if (!url(input).endsWith(WEBSITE_RESOURCE_MANIFEST_FILE)) return response;
    const manifest = WebsiteResourceManifestSchema.parse(await response.json());
    return Response.json({ ...manifest, formatVersion: manifest.formatVersion - 1 });
  };
  await expect(createResourceReader(request)("catalog", parseCatalog)).rejects.toThrow();
});
