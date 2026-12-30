import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { test, vi, type TestContext } from "vite-plus/test";
import { withLock } from "../src/lock.ts";

function deferred() {
  let resolve = () => {};
  const promise = new Promise<void>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

async function abandonedLock(context: TestContext) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "loomix-lock-"));
  context.onTestFinished(() => fs.rm(root, { recursive: true, force: true }));
  const directory = path.join(root, "sync.lock");
  const module = new URL("../src/lock.ts", import.meta.url).href;
  const child = spawnSync(process.execPath, [
    "--input-type=module",
    "-e",
    `import { withLock } from ${JSON.stringify(module)};
     await withLock(process.argv[1], () => process.exit(0));`,
    directory,
  ]);
  assert.equal(child.status, 0, child.stderr.toString());
  return { root, directory };
}

test("进程中断后可以立即回收锁并在完成后释放", async (context) => {
  const { root, directory } = await abandonedLock(context);
  assert.equal(await withLock(directory, () => "recovered", { timeout: 0 }), "recovered");
  assert.deepEqual(await fs.readdir(root), []);
});

test("两个等待者同时回收已退出进程的锁，只能有一个进入临界区", async (context) => {
  const { root, directory } = await abandonedLock(context);
  const [owner] = await fs.readdir(directory);
  const stale = path.join(directory, owner!);
  const firstObserved = deferred();
  const bothObserved = deferred();
  const entered = deferred();
  const release = deferred();
  let observed = 0;
  const unlink = fs.unlink.bind(fs);
  const spy = vi.spyOn(fs, "unlink").mockImplementation(async (file) => {
    if (file === stale) {
      if (++observed === 1) {
        firstObserved.resolve();
        await bothObserved.promise;
      } else {
        bothObserved.resolve();
        await entered.promise;
      }
    }
    return unlink(file);
  });
  const first = withLock(directory, async () => {
    entered.resolve();
    await release.promise;
  });
  try {
    await firstObserved.promise;
    await assert.rejects(
      withLock(directory, () => assert.fail(), { timeout: 0 }),
      /Timed out/,
    );
  } finally {
    release.resolve();
    await first;
    spy.mockRestore();
  }
  assert.deepEqual(await fs.readdir(root), []);
});
