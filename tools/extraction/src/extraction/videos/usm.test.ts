import { expect, test } from "vite-plus/test";
import {
  decodeUsmVideo,
  parseMpeg1SequenceHeader,
  parseUsmChunks,
  unmaskUsmVideoPayload,
  usmVideoMasks,
} from "./usm.ts";
import {
  maskUsmVideoPayload,
  mpeg1PictureFrame,
  mpeg1SequenceHeader,
  syntheticUsm,
} from "./fixtures/usm.ts";

test("零密钥 USM 解 mask 与加密互逆，小帧保持原样", () => {
  const masks = usmVideoMasks();
  for (const length of [0x240, 0x33f, 0x340, 0x400, 0x537]) {
    const plain = mpeg1PictureFrame(length, 0x2a);
    for (let index = 0x40; index < plain.length; index++)
      plain[index] = (index * 7 + length) & 0xff;
    plain.writeUInt32BE(0x00000100, 0);
    const masked = maskUsmVideoPayload(plain, masks);
    expect(unmaskUsmVideoPayload(masked, masks).equals(plain)).toBe(true);
  }
  const small = mpeg1PictureFrame(120, 0x33);
  expect(unmaskUsmVideoPayload(small, masks).equals(small)).toBe(true);
});

test("解析 USM 分块并还原纯视频 MPEG-1 流", () => {
  const source = syntheticUsm({ padding: 7 });
  const chunks = parseUsmChunks(source);
  expect(chunks.every((chunk) => chunk.signature !== 0x40534641)).toBe(true);
  const video = decodeUsmVideo(source);
  expect(video).toMatchObject({ width: 984, height: 544, fps: 30, frames: 3 });
  expect(
    video.bytes.equals(
      Buffer.concat([
        mpeg1SequenceHeader(),
        mpeg1PictureFrame(0x300, 0x11),
        mpeg1PictureFrame(120, 0x33),
      ]),
    ),
  ).toBe(true);
});

test("读取 MPEG-1 序列头分辨率与帧率", () => {
  expect(parseMpeg1SequenceHeader(mpeg1SequenceHeader(1280, 720, 8))).toEqual({
    width: 1280,
    height: 720,
    fps: 60,
  });
  expect(parseMpeg1SequenceHeader(mpeg1SequenceHeader(984, 544, 4)).fps).toBeCloseTo(29.97, 3);
  expect(() => parseMpeg1SequenceHeader(mpeg1PictureFrame())).toThrow("序列头缺失");
  expect(() => parseMpeg1SequenceHeader(mpeg1SequenceHeader(0, 0, 5))).toThrow("参数无效");
});

test("拒绝音轨、非零密钥、损坏分块和异常路径", () => {
  expect(() => decodeUsmVideo(syntheticUsm({ audio: true }))).toThrow("音频流");
  // 未按零密钥加密的载荷不能伪装成有效视频。
  const source = Buffer.from(syntheticUsm());
  const chunk = parseUsmChunks(source).filter(
    (entry) => entry.signature === 0x40534656 && entry.dataType === 0,
  )[0]!;
  const broken = Buffer.from(source);
  broken.fill(0, chunk.payloadStart, chunk.payloadStart + chunk.payloadSize);
  expect(() => decodeUsmVideo(broken)).toThrow();
  expect(() => parseUsmChunks(Buffer.from([0, 0, 0, 0]))).toThrow("尾部数据");
});
