import { z } from "zod";
import type { GuideInput } from "@loomix/schema/life-guide";
import { EvidenceSourceSchema } from "../evidence/domain-schema.ts";

const guideVideoPattern = /^[A-Za-z0-9_]+(?:\/[A-Za-z0-9_]+)*\.usm$/u;
const hashPattern = /^[a-f0-9]{64}$/u;

export function guideVideoReference(value: string): string {
  if (!guideVideoPattern.test(value)) throw new Error(`生活指南视频路径异常 ${value}`);
  return value;
}

export function guideVideoUse(pageId: number, input: GuideInput): string {
  return `guidePage:${pageId}:${input}.video`;
}

export const guideVideoSchema = z.strictObject({
  use: z.string().min(1),
  pageId: z.number().int().positive(),
  input: z.enum(["keyboard", "touch"]),
  reference: z.string().refine((value) => guideVideoPattern.test(value), "Invalid video reference"),
  sources: EvidenceSourceSchema.array().min(1),
});
export type GuideVideo = z.infer<typeof guideVideoSchema>;

export const extractedVideoSchema = z
  .strictObject({
    reference: z
      .string()
      .refine((value) => guideVideoPattern.test(value), "Invalid video reference"),
    source: z.string().min(1),
    file: z.string().regex(/^videos\/[a-f0-9]{64}\.m1v$/u),
    sha256: z.string().regex(hashPattern),
    bytes: z.number().int().positive(),
    codec: z.literal("mpeg1"),
    width: z.number().int().positive(),
    height: z.number().int().positive(),
    fps: z.number().positive(),
    frames: z.number().int().positive(),
  })
  .refine((video) => video.file === `videos/${video.sha256}.m1v`, "Video file must match its hash");
export type ExtractedVideo = z.infer<typeof extractedVideoSchema>;

export function videoFile(sha256: string): string {
  return `videos/${sha256}.m1v`;
}
