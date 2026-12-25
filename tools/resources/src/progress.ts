import { SingleBar } from "cli-progress";
import type { Writable } from "node:stream";
import type { UploadProgress } from "./transfer.ts";

type ProgressOutput = Writable & { isTTY?: boolean };

const labels = {
  prepare: "本地资源校验",
  reservation: "分配版本",
  images: "校验远程图片",
  videos: "校验远程视频",
  documents: "上传资源文档",
  inventory: "校验远程库存",
  marker: "写入并校验完成标记",
  manifest: "公网验收清单与基础资料",
  views: "公网验收页面文档",
  sample: "公网抽查图片",
  binding: "更新网站资源地址",
};

function elapsed(start: number) {
  return `${((performance.now() - start) / 1000).toFixed(1)}s`;
}

export function createUploadProgress(output: ProgressOutput = process.stderr, task = "资源发布") {
  const started = performance.now();
  let phase: keyof typeof labels | undefined;
  let phaseStarted = started;
  let retries = 0;
  let totalRetries = 0;
  let bar: SingleBar | undefined;
  let lastBucket = -1;
  let finished = false;

  function stopBar(): void {
    bar?.stop();
    bar = undefined;
  }

  function endPhase() {
    stopBar();
    if (phase) output.write(`${labels[phase]}耗时 ${elapsed(phaseStarted)}，重试 ${retries} 次\n`);
  }

  function update(progress: UploadProgress): void {
    if (finished) return;
    if (progress.phase === "retry") {
      retries += progress.retries;
      totalRetries += progress.retries;
      stopBar();
      output.write(
        `重试 ${progress.retries} 次 | ${progress.key}${progress.error ? ` | ${progress.error}` : ""}\n`,
      );
      return;
    }
    if (progress.phase !== phase) {
      endPhase();
      phase = progress.phase;
      phaseStarted = performance.now();
      retries = 0;
      lastBucket = -1;
    }
    const label = labels[phase];
    if (!("completed" in progress)) {
      output.write(`${label}…\n`);
      return;
    }
    const unit = phase === "images" ? "张" : phase === "videos" ? "段" : "份";
    const bytes = (progress.completedBytes / 1_048_576).toFixed(2);
    const totalBytes = (progress.totalBytes / 1_048_576).toFixed(2);
    if (output.isTTY && progress.total > 0) {
      if (!bar) {
        bar = new SingleBar({
          stream: output,
          format: `${label} [{bar}] {percentage}% | {value}/{total} ${unit} | {bytes}/{totalBytes} MiB`,
          barsize: 20,
          fps: 10,
          hideCursor: true,
          stopOnComplete: false,
        });
        bar.start(progress.total, progress.completed, { bytes, totalBytes });
      }
      bar.update(progress.completed, { bytes, totalBytes });
      return;
    }
    const percentage = progress.total
      ? Math.floor((progress.completed * 100) / progress.total)
      : 100;
    const bucket = Math.floor(percentage / 5);
    if (bucket > lastBucket) {
      lastBucket = bucket;
      output.write(
        `${label} ${percentage}% | ${progress.completed}/${progress.total} ${unit} | ${bytes}/${totalBytes} MiB\n`,
      );
    }
  }

  function finish(success = true): void {
    if (finished) return;
    endPhase();
    finished = true;
    output.write(
      `${task}${success ? "成功" : "失败"}，总耗时 ${elapsed(started)}，共重试 ${totalRetries} 次\n`,
    );
  }

  return { update, finish, fail: () => finish(false) };
}
