import { forEachConcurrent } from "./concurrency.ts";

export const transferPolicy = {
  images: 32,
  videos: 4,
  documents: 16,
  publicViews: 48,
  publicAttempts: 3,
  publicTimeout: 30_000,
  maxSockets: 48,
  connectionTimeout: 30_000,
  requestTimeout: 120_000,
  maxAttempts: 5,
  retryMode: "standard",
} as const;

export function documentJobs(value: string | number = transferPolicy.documents): number {
  const jobs = Number(value);
  if (!/^[1-9]\d*$/.test(String(value)) || !Number.isSafeInteger(jobs))
    throw new Error("--jobs 必须是正整数");
  return jobs;
}

type BatchPhase = "videos" | "images" | "documents" | "inventory" | "views";
export interface BatchProgress {
  phase: BatchPhase;
  completed: number;
  total: number;
  completedBytes: number;
  totalBytes: number;
}
export type UploadProgress =
  | BatchProgress
  | { phase: "prepare" | "reservation" | "marker" | "manifest" | "sample" | "binding" }
  | { phase: "retry"; key: string; retries: number; error?: string };
export type ReportProgress = (event: UploadProgress) => void;

export function batchProgress(
  phase: BatchPhase,
  total: number,
  totalBytes: number,
  report?: ReportProgress,
) {
  const progress = { phase, completed: 0, total, completedBytes: 0, totalBytes };
  report?.({ ...progress });
  return (bytes: number) => {
    progress.completed++;
    progress.completedBytes += bytes;
    report?.({ ...progress });
  };
}

export async function transferFiles<File>(
  phase: Exclude<BatchPhase, "inventory">,
  files: readonly File[],
  jobs: number,
  size: (file: File) => number,
  key: (file: File) => string,
  visit: (file: File) => Promise<void>,
  report?: ReportProgress,
) {
  const advance = batchProgress(
    phase,
    files.length,
    files.reduce((sum, file) => sum + size(file), 0),
    report,
  );
  let failed = false;
  await forEachConcurrent(files, jobs, async (file) => {
    try {
      await visit(file);
      if (!failed) advance(size(file));
    } catch (cause) {
      failed = true;
      throw new Error(`${key(file)}：${String(cause)}`, { cause });
    }
  });
}
