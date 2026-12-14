import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, test } from "vite-plus/test";
import { stageScript } from "./stage-source-maps.ts";

test("上传副本保留调试标记，公开分包与分离上传前的字节一致", async () => {
  const root = await mkdtemp(path.join(tmpdir(), "loomix-maps-"));
  try {
    const source = path.join(root, "client.js");
    const target = path.join(root, "upload.js");
    const id = "0baa760c-b612-4160-bf4f-7073de10e205";
    const script = `globalThis._sentryDebugIdIdentifier="sentry-dbid-${id}";`;
    for (const content of [script, `${script}\n//# debugId=${id}`]) {
      await writeFile(source, content);
      await stageScript(source, target);
      expect(await readFile(target, "utf8")).toBe(content);
      expect(await readFile(source, "utf8")).toBe(script);
    }
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
