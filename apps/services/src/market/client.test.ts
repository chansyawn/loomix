import { expect, test } from "vite-plus/test";
import { gameServers, serverIds, type GameServer } from "@loomix/schema/game-servers";
import { MarketClient } from "./client.ts";
import { platforms, sessionHeader } from "./session.ts";
import { regions } from "./snapshot.ts";

function reply(data: unknown, retcode = 0, headers?: HeadersInit) {
  return Response.json({ data, retcode }, { headers });
}
function profile(server: GameServer) {
  const { biz } = platforms[gameServers[server].region];
  return { region: regions[server], game_biz: biz, game_uid: "fake-" + server };
}
const list = { entries: [], cur_batch_id: 41, cur_refresh_end_time: "1900000000" };
function clientFor(server: GameServer, replies: Response[], deadline?: number) {
  const calls: { url: URL; method: string; headers: Headers; body: unknown }[] = [];
  const account = gameServers[server].region;
  const client = new MarketClient(account, [], () => true, {
    deadline,
    request: async (input, init) => {
      const url = new URL(input instanceof Request ? input.url : input);
      calls.push({
        url,
        method: init?.method ?? "GET",
        headers: new Headers(init?.headers),
        body: typeof init?.body === "string" ? JSON.parse(init.body) : null,
      });
      const response = replies.shift();
      if (!response) throw new Error("额外请求");
      return response;
    },
  });
  return { client, calls };
}
test("超过单品请求的总时限后不再向上游发出请求", async () => {
  const { client, calls } = clientFor("asia", [], Date.now() - 1);
  await expect(client.start("asia")).rejects.toMatchObject({ reason: "upstream" });
  expect(calls).toHaveLength(0);
  expect(client.requests).toBe(0);
});

for (const server of serverIds) {
  test(server + " 只使用本平台角色，并在切换后核对实际 UID 和区服", async () => {
    const target = profile(server);
    const platform = platforms[gameServers[server].region];
    const { client, calls } = clientFor(server, [
      reply({ list: [target] }),
      reply({ ...target, game_uid: "old" }),
      reply({}, 0, { "Set-Cookie": "e_hyg_token=example; Path=/; Max-Age=90" }),
      reply({ ...target, game: "hyg", game_biz: "" }),
      reply(list),
    ]);
    await client.start(server);
    await client.list(server, "furniture", 101);
    expect(calls).toHaveLength(5);
    expect(client.requests).toBe(5);
    expect(calls[0].url.hostname).toBe(platform.roles);
    expect(calls[0].url.searchParams.get("region")).toBe(target.region);
    expect(calls.slice(1).every((call) => call.url.hostname === platform.api)).toBe(true);
    expect(calls[2]).toMatchObject({
      method: "POST",
      body: { uid: target.game_uid, region: target.region, game_biz: platform.biz, lang: "zh-cn" },
    });
    expect(calls[2].url.search).toBe("");
    expect(calls[3].headers.get("Cookie")).toBe("e_hyg_token=example");
    expect(calls[4].url.searchParams.get("filter_item_id")).toBe("101");
    expect(calls[4].url.searchParams.get("category_l1")).toBe("4");
    expect(sessionHeader(client.session, calls[3].url, Date.now() + 91000)).toBe("");
  });
}
test("活动复核仅在明确为本游戏且区服、UID 一致时接受空业务标识", async () => {
  const target = profile("asia");
  const current = { ...target, game: "hyg", game_biz: "" };
  const existing = clientFor("asia", [reply({ list: [target] }), reply(current)]);
  await existing.client.start("asia");
  expect(existing.calls).toHaveLength(2);
  for (const mismatch of [
    { game: undefined },
    { game: "other" },
    { game_biz: "hyg_cn" },
    { region: regions.europe },
    { game_uid: "other" },
    { game: "other", game_biz: target.game_biz },
  ]) {
    const bad = { ...current, ...mismatch };
    const { client } = clientFor("asia", [
      reply({ list: [target] }),
      reply(bad),
      reply(target),
      reply(bad),
    ]);
    await expect(client.start("asia")).rejects.toMatchObject({ reason: "wrong_role" });
    await expect(client.list("asia", "crops")).rejects.toMatchObject({ reason: "wrong_role" });
  }
});
test("角色列表需匹配账号和目标服，缺角色、被禁、选中错误或跨平台均不得继续取样", async () => {
  const target = profile("asia");
  const absent = clientFor("asia", [
    reply({ list: [profile("europe"), { ...target, is_banned: true }] }),
  ]);
  await expect(absent.client.start("asia")).rejects.toMatchObject({ reason: "no_role" });
  await expect(absent.client.start("cn")).rejects.toMatchObject({ reason: "wrong_role" });
  expect(absent.calls).toHaveLength(1);
  const bad = clientFor("asia", [
    reply({ list: [target] }),
    reply(profile("america")),
    reply({}),
    reply({ ...target, game_uid: "unrelated" }),
  ]);
  await expect(bad.client.start("asia")).rejects.toMatchObject({ reason: "wrong_role" });
  await expect(bad.client.list("asia", "crops")).rejects.toMatchObject({ reason: "wrong_role" });
  expect(bad.calls).toHaveLength(4);
});
test("活动身份失效后只恢复一次并复核，主会话失效直接暂停", async () => {
  const target = profile("europe");
  const { client, calls } = clientFor("europe", [
    reply({ list: [target] }),
    reply(target),
    reply(null, -100),
    reply({}),
    reply(target),
    reply(list),
    reply(null, -100),
  ]);
  await client.start("europe");
  expect(await client.list("europe", "crops")).toEqual(list);
  await expect(client.list("europe", "clothing")).rejects.toMatchObject({ reason: "session" });
  expect(calls.filter((c) => c.method === "POST")).toHaveLength(1);
  const missing = clientFor("cn", [reply(null, -100)]);
  await expect(missing.client.start("cn")).rejects.toMatchObject({ reason: "login" });
  expect(missing.calls).toHaveLength(1);
});
test("初始化已恢复时不做第二次登录，拒绝换服后读取旧服", async () => {
  const target = profile("asia");
  const { client, calls } = clientFor("asia", [
    reply({ list: [target] }),
    reply(null, -100),
    reply({}),
    reply(target),
    reply(null, -100),
  ]);
  await client.start("asia");
  await expect(client.list("europe", "crops")).rejects.toMatchObject({ reason: "wrong_role" });
  await expect(client.list("asia", "crops")).rejects.toMatchObject({ reason: "session" });
  expect(calls).toHaveLength(5);
});
test("限流遵循 Retry-After，GET 网络错误重试一次，过期任务不重试", async () => {
  const { client, calls } = clientFor("asia", [
    new Response(null, { status: 429, headers: { "Retry-After": "1800" } }),
  ]);
  const before = Date.now();
  const reason: unknown = await client.start("asia").catch((err: unknown) => err);
  expect(reason).toMatchObject({ reason: "limited" });
  expect((reason as { retryAt: number }).retryAt).toBeGreaterThanOrEqual(before + 1800000);
  expect(calls).toHaveLength(1);
  const stopped = new MarketClient("cn", [], () => false);
  await expect(stopped.start("cn")).rejects.toMatchObject({ reason: "cancelled" });
  const failed = clientFor("cn", []);
  await expect(failed.client.start("cn")).rejects.toMatchObject({ reason: "upstream" });
  expect(failed.calls).toHaveLength(2);
  expect(failed.client.requests).toBe(2);
});
test("不展开截断字典，商品按中文名缩小范围，作物集不完整则降级", async () => {
  const target = profile("cn");
  const dict = { items: [{ id: 20 }, { id: 20 }], has_more: true, offset: 1 };
  const { client, calls } = clientFor("cn", [
    reply({ list: [target] }),
    reply(target),
    reply(dict),
    reply(dict),
  ]);
  await client.start("cn");
  expect(await client.options("cn", "crops")).toBeNull();
  expect(await client.options("cn", "furniture", "示例")).toEqual([20]);
  expect(calls[3].url.searchParams.get("value")).toBe("示例");
  expect(calls).toHaveLength(4);
});

test("临时网关错误可恢复，切换角色和预算不足时不重试", async () => {
  const target = profile("asia");
  const gateway = () => new Response(null, { status: 502 });
  const ok = clientFor("asia", [gateway(), reply({ list: [target] }), reply(target)]);
  await ok.client.start("asia");
  expect(ok.calls.map((c) => c.method)).toEqual(["GET", "GET", "GET"]);
  const post = clientFor("asia", [
    reply({ list: [target] }),
    reply({ ...target, game_uid: "old" }),
    gateway(),
  ]);
  await expect(post.client.start("asia")).rejects.toMatchObject({ reason: "upstream" });
  expect(post.calls.map((c) => c.method)).toEqual(["GET", "GET", "POST"]);
  const short = clientFor("asia", [gateway()], Date.now() + 500);
  await expect(short.client.start("asia")).rejects.toMatchObject({ reason: "upstream" });
  expect(short.calls).toHaveLength(1);
});

test("GET 响应体中断时重试，格式错误不重试", async () => {
  const target = profile("asia");
  const broken = new Response(
    new ReadableStream({
      start(controller) {
        controller.error(new TypeError("interrupted"));
      },
    }),
  );
  const first = clientFor("asia", [broken, reply({ list: [target] }), reply(target)]);
  await first.client.start("asia");
  expect(first.calls).toHaveLength(3);
  const invalid = clientFor("asia", [new Response("{")]);
  await expect(invalid.client.start("asia")).rejects.toMatchObject({ reason: "format" });
  expect(invalid.calls).toHaveLength(1);
});

test("角色查询和登录只有明确失效才暂停，未知业务码和访问策略错误按临时异常处理", async () => {
  const target = profile("cn");
  for (const login of [true, false]) {
    for (const [response, reason] of [
      [reply(null, -100), "login"],
      [Response.json({ retcode: -100 }), "login"],
      [new Response(null, { status: 401 }), "login"],
      [new Response(null, { status: 403 }), "upstream"],
      [reply(null, 123456), "upstream"],
      [Response.json({ retcode: 123456 }), "upstream"],
    ] as const) {
      const before = login ? [reply({ list: [target] }), reply(null, -100)] : [];
      const { client } = clientFor("cn", [...before, response]);
      await expect(client.start("cn")).rejects.toMatchObject({ reason });
    }
  }
  const restored = clientFor("cn", [
    reply({ list: [target] }),
    new Response(null, { status: 401 }),
    reply({}),
    reply(target),
  ]);
  await restored.client.start("cn");
  expect(restored.calls.filter((call) => call.method === "POST")).toHaveLength(1);
});
