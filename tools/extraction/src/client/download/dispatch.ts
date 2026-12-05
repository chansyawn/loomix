import fs from "node:fs/promises";
import { Message } from "./protobuf.ts";

export const platform = "StandaloneWindows64";
export type ChannelName = "res" | "data" | "silence_data";
export interface Channel {
  name: ChannelName;
  revision: number;
  branch: string;
  suffix: string;
  directory: string;
  manifest?: { bytes: number; md5: string };
}

function https(url: string | URL): URL {
  const result = new URL(url);
  if (result.protocol !== "https:") throw new Error("Expected an HTTPS download URL");
  return result;
}

export async function fetchBytes(url: string | URL): Promise<Buffer> {
  let current = https(url);
  const signal = AbortSignal.timeout(60_000);
  for (let redirects = 0; redirects <= 10; redirects++) {
    const response = await fetch(current, { signal, redirect: "manual" });
    if (response.ok) return Buffer.from(await response.arrayBuffer());
    await response.body?.cancel();
    const location = response.headers.get("location");
    if (response.status < 300 || response.status >= 400 || !location)
      throw new Error(`HTTP ${response.status}: ${current.origin}${current.pathname}`);
    current = https(new URL(location, current));
  }
  throw new Error("Too many HTTP redirects");
}

function gameConfig(raw: Buffer) {
  const ascii = raw.toString("latin1");
  const version = /CNRELWin\d+(?:\.\d+)+/.exec(ascii)?.[0];
  const endpoints = [...ascii.matchAll(/https:\/\/[\w.-]+\/query_region_list/g)];
  const entry = endpoints.find(([url]) => url.startsWith("https://prod-global-cn-"))?.[0];
  const last = endpoints.at(-1);
  const marker = Buffer.from([3, 0, 0, 0, ...Buffer.from("hyg"), 0]);
  const index = raw.indexOf(marker);
  if (!version || !entry || !last || index < 0) throw new Error("Unknown CN PC GameConfig");
  const offset = index + marker.length;
  const size = raw.readUInt32LE(offset);
  const manifestId = ascii.slice(offset + 4, offset + 4 + size);
  const aligned = Math.ceil((last.index + last[0].length) / 4) * 4;
  const length = raw.readUInt32LE(aligned);
  const seed = ascii.slice(aligned + 4, aligned + 4 + length);
  if (
    manifestId.length !== size ||
    !/^\d{1,16}$/.test(manifestId) ||
    seed.length !== length ||
    !/^[\w-]{1,128}$/.test(seed)
  )
    throw new Error("Invalid CN PC GameConfig");
  return { version, entry, manifestId, seed };
}

async function query(endpoint: string, params: Record<string, string>) {
  const url = https(endpoint);
  url.search = new URLSearchParams(params).toString();
  const encoded = (await fetchBytes(url)).toString().trim();
  const bytes = Buffer.from(encoded, "base64");
  if (!bytes.length || bytes.toString("base64") !== encoded)
    throw new Error("Invalid dispatch response");
  const message = new Message(bytes);
  const status = message.integer(1, 0);
  if (status) throw new Error(`${url.pathname} returned retcode=${status}`);
  return message;
}

export async function discover(asset: string) {
  const { version, entry, manifestId, seed } = gameConfig(await fs.readFile(asset));
  const params = {
    version,
    channel_id: "1",
    sub_channel_id: "1",
    platform: "3",
    lang: "2",
    account_uid: "",
    account_type: "0",
  };
  const list = await query(entry, params);
  const region = list.messages(2).find((item) => item.text(1) === "prod_gf_cn");
  if (!region) throw new Error("Missing prod_gf_cn region");
  const info = (await query(region.text(4), { ...params, dispatchSeed: seed })).message(3);
  const res = info.message(22);
  const data = info.message(36);
  const channels: Channel[] = [];
  function channel(
    name: ChannelName,
    server: string,
    revision: number,
    branch: string,
    suffix: string,
    manifest?: Channel["manifest"],
  ) {
    if (
      !revision ||
      !/^[\w.-]+$/.test(branch) ||
      branch === "." ||
      branch === ".." ||
      !/^[\w-]*$/.test(suffix)
    )
      throw new Error(`Invalid ${name} revision`);
    const output = `output_${revision}${suffix ? `_${suffix}` : ""}`;
    const route =
      name === "res"
        ? `game_res/${branch}/${output}/client/${platform}/`
        : `design_data/${branch}/${output}/${name === "data" ? "client/General" : `client_silence/${platform}`}/`;
    const directory = new URL(route, https(server.replace(/\/?$/, "/"))).href;
    channels.push({ name, revision, branch, suffix, directory, manifest });
  }
  channel("res", info.text(8), res.integer(1), res.text(6), res.text(8, ""), {
    bytes: res.integer(9),
    md5: res.text(3),
  });
  channel("data", info.text(9), data.integer(1), data.text(3), data.text(2, ""), {
    bytes: data.integer(7),
    md5: data.text(6),
  });
  const silence = data.integer(4, 0);
  if (silence) channel("silence_data", info.text(9), silence, data.text(3), data.text(5, ""));
  return { version, manifestId, channels };
}
