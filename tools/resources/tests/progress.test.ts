import { PassThrough } from "node:stream";
import { expect, test } from "vite-plus/test";
import { createUploadProgress } from "../src/progress.ts";
import type { BatchProgress } from "../src/transfer.ts";

const initial: BatchProgress = {
  phase: "images",
  completed: 0,
  total: 100,
  completedBytes: 0,
  totalBytes: 1_048_576,
};

function output(isTTY: boolean) {
  const stream = Object.assign(new PassThrough(), { isTTY, columns: 160 });
  let text = "";
  stream.on("data", (data: Buffer) => {
    text += data.toString();
  });
  return { stream, text: () => text };
}

test("non-TTY progress prints percentage milestones without ANSI control codes", () => {
  const target = output(false);
  const reporter = createUploadProgress(target.stream);
  for (const completed of [0, 1, 4, 5, 6, 50, 100]) {
    reporter.update({
      ...initial,
      completed,
      completedBytes: (initial.totalBytes * completed) / 100,
    });
  }
  expect(target.text().split("\n").filter(Boolean)).toHaveLength(4);
  expect(target.text()).toContain("校验远程图片 50% | 50/100 张 | 0.50/1.00 MiB");
  expect(target.text()).not.toContain("\u001b");
  expect(target.text()).not.toContain("发布成功");
  reporter.update({ ...initial, phase: "videos", completed: 50, completedBytes: 524_288 });
  reporter.update({ ...initial, phase: "documents" });
  reporter.update({ phase: "retry", key: "index.json", retries: 2 });
  reporter.update({ phase: "manifest" });
  reporter.update({ phase: "retry", key: "_complete.json", retries: 1, error: "HTTP 503" });
  reporter.update({ phase: "sample" });
  expect(target.text()).toContain("校验远程视频 50% | 50/100 段 | 0.50/1.00 MiB");
  expect(target.text()).toContain("上传资源文档 0% | 0/100 份");
  expect(target.text()).toMatch(/上传资源文档耗时 .*重试 2 次/);
  expect(target.text()).toContain("_complete.json | HTTP 503");
  expect(target.text()).toContain("公网抽查媒体");
  reporter.finish();
  expect(target.text()).toMatch(/资源发布成功，总耗时 .*共重试 3 次/);
});

test("TTY progress renders a cli-progress bar and restores the cursor on failure", () => {
  const target = output(true);
  const reporter = createUploadProgress(target.stream);
  try {
    reporter.update(initial);
    reporter.update({ ...initial, completed: 25, completedBytes: initial.totalBytes / 4 });
  } finally {
    reporter.fail();
  }
  expect(target.text()).toContain("校验远程图片 [");
  expect(target.text()).toContain("25/100 张 | 0.25/1.00 MiB");
  expect(target.text()).toContain("\u001b[?25h");
  expect(target.text()).not.toContain("100%");
  expect(target.text()).toContain("资源发布失败");
  const stopped = target.text();
  reporter.finish();
  reporter.fail();
  expect(target.text()).toBe(stopped);
});

test("空的图片和视频批次显示零用量并跳过终端动画", () => {
  const target = output(true);
  const reporter = createUploadProgress(target.stream);
  reporter.update({ ...initial, total: 0, totalBytes: 0 });
  reporter.update({ ...initial, phase: "videos", total: 0, totalBytes: 0 });
  reporter.finish();
  expect(target.text()).toContain("0/0 张 | 0.00/0.00 MiB");
  expect(target.text()).toContain("0/0 段 | 0.00/0.00 MiB");
  expect(target.text()).not.toContain("\u001b");
  expect(target.text()).toContain("资源发布成功");
});

test("completion stops the TTY bar before reporting publication success", () => {
  const target = output(true);
  const reporter = createUploadProgress(target.stream);
  try {
    reporter.update(initial);
    reporter.update({ ...initial, completed: 100, completedBytes: initial.totalBytes });
    reporter.update({ phase: "marker" });
    expect(target.text()).toContain("100/100 张");
    expect(target.text()).not.toContain("发布成功");
    reporter.finish();
    expect(target.text()).toContain("资源发布成功");
  } finally {
    reporter.fail();
  }
});
