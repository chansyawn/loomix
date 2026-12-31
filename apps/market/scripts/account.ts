import { spawnSync } from "node:child_process";
import { devNull } from "node:os";
import { stdin, stdout } from "node:process";
import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import { fileURLToPath } from "node:url";
import { readEnvironment } from "@loomix/resources/environment";
import { accountCookie, accountServers } from "../src/account.ts";
import { MarketClient, failure } from "../src/client.ts";
import { initialSession, type Account } from "../src/session.ts";
import { generateKey, readCredentials, saveCredentials, secretNames } from "./credentials.ts";

const worker = "loomix-market";

function production() {
  const { CLOUDFLARE_ACCOUNT_ID: id, CLOUDFLARE_API_TOKEN: token } = readEnvironment();
  if (!id) throw new Error("请先在根目录 .env 设置 CLOUDFLARE_ACCOUNT_ID");
  const env = { ...process.env };
  for (const key of Object.keys(env))
    if (/^(CF_|CLOUDFLARE_|MARKET_|WRANGLER_)/.test(key)) delete env[key];
  env.CLOUDFLARE_ACCOUNT_ID = id;
  if (token) env.CLOUDFLARE_API_TOKEN = token;
  function secret(args: string[], value?: string) {
    // 不通过命令行参数传递凭据，也不回显 Wrangler 的原始错误和请求。
    const result = spawnSync(
      process.execPath,
      [
        fileURLToPath(new URL("../node_modules/wrangler/bin/wrangler.js", import.meta.url)),
        "secret",
        ...args,
        "--name",
        worker,
        "--env-file",
        devNull,
      ],
      {
        cwd: new URL("../", import.meta.url),
        env,
        input: value,
        encoding: "utf8",
        timeout: 60_000,
      },
    );
    if (result.status !== 0)
      throw new Error("操作失败，请检查 Wrangler 登录、目标账号、Worker 和权限");
    return result.stdout;
  }
  function list() {
    const data = JSON.parse(secret(["list", "--format", "json"])) as { name: string }[];
    return new Set(data.map((entry) => entry.name));
  }
  return { id, list, secret };
}

async function verify(account: Account, cookie: string) {
  const client = new MarketClient(account, initialSession(account, cookie), () => true);
  const found = [];
  for (const server of accountServers(account)) {
    try {
      await client.target(server);
      found.push(server);
    } catch (error) {
      const { reason } = failure(error);
      if (reason !== "no_role") throw new Error("角色校验失败（" + reason + "），未修改凭据");
    }
  }
  if (!found.length) throw new Error("该账号没有可用角色，未修改凭据");
  console.log("可用区服  " + found.join(" / "));
}

async function main() {
  if (!stdin.isTTY || !stdout.isTTY || process.argv.length > 2)
    throw new Error("请直接在交互终端运行 vp run market:account，不接受命令行凭据");
  let hidden = false;
  const output = new Writable({
    write(chunk, _encoding, done) {
      if (!hidden) stdout.write(chunk);
      done();
    },
  });
  const rl = createInterface({ input: stdin, output, terminal: true, historySize: 0 });
  const cancel = new AbortController();
  rl.on("SIGINT", () => cancel.abort());
  const ask = (label: string) => rl.question(label + "  ", { signal: cancel.signal });
  try {
    const target = await ask("管理环境   1 本地   2 生产");
    if (target !== "1" && target !== "2") return;
    const remote = target === "2" ? production() : undefined;
    if (remote) console.log("生产 " + remote.id + " / " + worker);
    const local = remote ? {} : readCredentials();
    const configured = remote?.list() ?? new Set(Object.keys(local));
    for (const name of secretNames) console.log(name, configured.has(name) ? "已配置" : "未配置");
    const action = await ask("操作   1 添加或更新   2 验证区服   3 停用账号   回车退出");
    if (!["1", "2", "3"].includes(action)) return;
    const choice = await ask("账号   1 国服   2 国际服");
    if (choice !== "1" && choice !== "2") return;
    const account = choice === "1" ? "cn" : "global";
    const name = account === "cn" ? "MARKET_CN" : "MARKET_GLOBAL";
    let cookie: string | undefined;
    if (action !== "3") {
      if (action === "2" && !remote && local[name]) {
        cookie = local[name];
      } else {
        if (action === "2" && remote) console.log("生产凭据不可回读，本次仅验证输入的 Cookie。");
        stdout.write("输入专用账号 Cookie（不回显）  ");
        hidden = true;
        try {
          cookie = accountCookie(account, await ask(""));
        } finally {
          hidden = false;
          stdout.write("\n");
        }
      }
      await verify(account, cookie!);
      if (action === "2") return;
    } else if (!configured.has(name)) {
      console.log("该账号未配置");
      return;
    }
    const init = !!cookie && !configured.has("MARKET_KEY");
    if (init) console.log("首次配置将一并生成独立的 MARKET_KEY。");
    const operation = (cookie ? "更新 " : "删除 ") + name;
    if (remote) {
      if ((await ask(operation + " 将立即发布生产 Worker。输入 " + worker + " 确认")) !== worker)
        return;
      if (init) remote.secret(["put", "MARKET_KEY"], generateKey());
      remote.secret([cookie ? "put" : "delete", name], cookie);
      if (remote.list().has(name) !== !!cookie) throw new Error("操作未生效，请核对生产 Worker");
      console.log("已" + operation + "，下一轮调度重新检查账号。");
    } else {
      if (!cookie && (await ask(operation + "，输入 yes 确认")) !== "yes") return;
      if (init) local.MARKET_KEY = generateKey();
      local[name] = cookie;
      await saveCredentials(local);
      console.log("已" + operation + "。如正在联调，请重启开发服务器。");
    }
  } finally {
    rl.close();
  }
}

try {
  await main();
} catch (error) {
  if (!(error instanceof Error && error.name === "AbortError")) {
    console.error(
      error instanceof Error && error.constructor === Error
        ? error.message
        : "操作失败，请检查配置",
    );
    process.exitCode = 1;
  }
}
