const signatureSfv = 0x40534656;
const signatureSfa = 0x40534641;
const chunkHeaderSize = 32;
const videoMaskStart = 0x40;
const maskSize = 0x20;
const maskRegionSize = 0x100;

const mpeg1FrameRates = [
  { numerator: 24000, denominator: 1001 },
  { numerator: 24, denominator: 1 },
  { numerator: 25, denominator: 1 },
  { numerator: 30000, denominator: 1001 },
  { numerator: 30, denominator: 1 },
  { numerator: 50, denominator: 1 },
  { numerator: 60000, denominator: 1001 },
  { numerator: 60, denominator: 1 },
] as const;

export interface UsmChunk {
  signature: number;
  dataSize: number;
  dataOffset: number;
  paddingSize: number;
  chno: number;
  dataType: number;
  frameTime: number;
  frameRate: number;
  payloadStart: number;
  payloadSize: number;
}

export interface Mpeg1SequenceHeader {
  width: number;
  height: number;
  fps: number;
}

export interface DecodedUsmVideo extends Mpeg1SequenceHeader {
  bytes: Buffer;
  frames: number;
}

function signatureName(signature: number): string {
  return Buffer.from([
    (signature >>> 24) & 0xff,
    (signature >>> 16) & 0xff,
    (signature >>> 8) & 0xff,
    signature & 0xff,
  ]).toString("latin1");
}

export function parseUsmChunks(data: Uint8Array): UsmChunk[] {
  const buffer = Buffer.isBuffer(data) ? data : Buffer.from(data);
  const chunks: UsmChunk[] = [];
  let offset = 0;
  while (offset + chunkHeaderSize <= buffer.length) {
    if (offset + 8 > buffer.length) throw new Error(`USM 分块头不完整 @0x${offset.toString(16)}`);
    const signature = buffer.readUInt32BE(offset);
    const dataSize = buffer.readUInt32BE(offset + 4);
    const dataOffset = buffer[offset + 9]!;
    const paddingSize = buffer.readUInt16BE(offset + 10);
    const chno = buffer[offset + 12]!;
    const dataType = buffer[offset + 15]!;
    const frameTime = buffer.readUInt32BE(offset + 16);
    const frameRate = buffer.readUInt32BE(offset + 20);
    const nextOffset = offset + dataSize + 8;
    if (dataSize < 0x18 || nextOffset > buffer.length)
      throw new Error(`USM 分块长度异常 @0x${offset.toString(16)}`);
    const payloadStart = offset + 8 + dataOffset;
    const payloadSize = dataSize - dataOffset - paddingSize;
    if (payloadSize < 0 || payloadStart + payloadSize > buffer.length)
      throw new Error(`USM 分块载荷越界 @0x${offset.toString(16)}`);
    chunks.push({
      signature,
      dataSize,
      dataOffset,
      paddingSize,
      chno,
      dataType,
      frameTime,
      frameRate,
      payloadStart,
      payloadSize,
    });
    offset = nextOffset;
  }
  if (offset !== buffer.length)
    throw new Error(`USM 存在无法解析的尾部数据 @0x${offset.toString(16)}`);
  return chunks;
}

export function usmVideoMasks(
  key1: Uint8Array = new Uint8Array(4),
  key2: Uint8Array = new Uint8Array(4),
): { mask1: Uint8Array; mask2: Uint8Array } {
  if (key1.length !== 4 || key2.length !== 4) throw new Error("USM key must be 4 bytes");
  const v = new Uint8Array(maskSize);
  v[0x00] = key1[0]!;
  v[0x01] = key1[1]!;
  v[0x02] = key1[2]!;
  v[0x03] = (key1[3]! - 0x34) & 0xff;
  v[0x04] = (key2[0]! + 0xf9) & 0xff;
  v[0x05] = key2[1]! ^ 0x13;
  v[0x06] = (key2[2]! + 0x61) & 0xff;
  v[0x07] = v[0x00]! ^ 0xff;
  v[0x08] = (v[0x02]! + v[0x01]!) & 0xff;
  v[0x09] = (v[0x01]! - v[0x07]!) & 0xff;
  v[0x0a] = v[0x02]! ^ 0xff;
  v[0x0b] = v[0x01]! ^ 0xff;
  v[0x0c] = (v[0x0b]! + v[0x09]!) & 0xff;
  v[0x0d] = (v[0x08]! - v[0x03]!) & 0xff;
  v[0x0e] = v[0x0d]! ^ 0xff;
  v[0x0f] = (v[0x0a]! - v[0x0b]!) & 0xff;
  v[0x10] = (v[0x08]! - v[0x0f]!) & 0xff;
  v[0x11] = v[0x10]! ^ v[0x07]!;
  v[0x12] = v[0x0f]! ^ 0xff;
  v[0x13] = v[0x03]! ^ 0x10;
  v[0x14] = (v[0x04]! - 0x32) & 0xff;
  v[0x15] = (v[0x05]! + 0xed) & 0xff;
  v[0x16] = v[0x06]! ^ 0xf3;
  v[0x17] = (v[0x13]! - v[0x0f]!) & 0xff;
  v[0x18] = (v[0x15]! + v[0x07]!) & 0xff;
  v[0x19] = (0x21 - v[0x13]!) & 0xff;
  v[0x1a] = v[0x14]! ^ v[0x17]!;
  v[0x1b] = (v[0x16]! + v[0x16]!) & 0xff;
  v[0x1c] = (v[0x17]! + 0x44) & 0xff;
  v[0x1d] = (v[0x03]! + v[0x04]!) & 0xff;
  v[0x1e] = (v[0x05]! - v[0x16]!) & 0xff;
  v[0x1f] = v[0x1d]! ^ v[0x13]!;
  const mask2 = v.map((value) => value ^ 0xff);
  return { mask1: v, mask2 };
}

export function unmaskUsmVideoPayload(payload: Uint8Array, masks = usmVideoMasks()): Buffer {
  const data = Buffer.from(payload);
  const size = data.length - videoMaskStart;
  if (size < 0x200) return data;
  const firstStart = videoMaskStart + maskRegionSize;
  const firstSize = size - maskRegionSize;
  const fullBlocks = Math.floor(firstSize / maskSize);
  const tailSize = firstSize % maskSize;
  const mask = Uint8Array.from(masks.mask2);
  let position = firstStart;
  for (let block = 0; block < fullBlocks; block++, position += maskSize) {
    for (let index = 0; index < maskSize; index++)
      data[position + index] = data[position + index]! ^ mask[index]!;
    for (let index = 0; index < maskSize; index++)
      mask[index] = data[position + index]! ^ masks.mask2[index]!;
  }
  for (let index = 0; index < tailSize; index++)
    data[position + index] = data[position + index]! ^ mask[index & (maskSize - 1)]!;

  const headMask = Uint8Array.from(masks.mask1);
  const nextMask = new Uint8Array(maskSize);
  for (let block = 0; block < maskRegionSize / maskSize; block++) {
    const start = videoMaskStart + block * maskSize;
    const reference = start + maskRegionSize;
    for (let index = 0; index < maskSize; index++)
      nextMask[index] = headMask[index]! ^ data[reference + index]!;
    for (let index = 0; index < maskSize; index++)
      data[start + index] = data[start + index]! ^ nextMask[index]!;
    headMask.set(nextMask);
  }
  return data;
}

export function parseMpeg1SequenceHeader(bytes: Uint8Array): Mpeg1SequenceHeader {
  const buffer = Buffer.isBuffer(bytes) ? bytes : Buffer.from(bytes);
  if (buffer.length < 8 || buffer.readUInt32BE(0) !== 0x000001b3)
    throw new Error("MPEG-1 序列头缺失");
  const width = (buffer[4]! << 4) | (buffer[5]! >> 4);
  const height = ((buffer[5]! & 0x0f) << 8) | buffer[6]!;
  const rateCode = buffer[7]! & 0x0f;
  const rate = mpeg1FrameRates[rateCode - 1];
  if (!width || !height || !rate) throw new Error("MPEG-1 序列头参数无效");
  return { width, height, fps: rate.numerator / rate.denominator };
}

export function decodeUsmVideo(source: Uint8Array): DecodedUsmVideo {
  const data = Buffer.isBuffer(source) ? source : Buffer.from(source);
  const chunks = parseUsmChunks(data);
  if (chunks.some((chunk) => chunk.signature === signatureSfa))
    throw new Error("生活指南视频包含音频流，当前仅支持无音轨 USM");
  const video = chunks.filter((chunk) => chunk.signature === signatureSfv && chunk.dataType === 0);
  if (!video.length) throw new Error("USM 中没有视频帧");
  const masks = usmVideoMasks();
  const frames: Buffer[] = [];
  let header: Mpeg1SequenceHeader | undefined;
  for (const [index, chunk] of video.entries()) {
    const payload = data.subarray(chunk.payloadStart, chunk.payloadStart + chunk.payloadSize);
    if (chunk.payloadSize <= 0) throw new Error(`USM 视频帧为空 #${index}`);
    const plain = unmaskUsmVideoPayload(payload, masks);
    const sequenceHeader =
      plain.length >= 8 && plain.readUInt32BE(0) === 0x000001b3
        ? parseMpeg1SequenceHeader(plain)
        : null;
    if (sequenceHeader) {
      if (!header) header = sequenceHeader;
      else if (
        sequenceHeader.width !== header.width ||
        sequenceHeader.height !== header.height ||
        sequenceHeader.fps !== header.fps
      )
        throw new Error(`MPEG-1 序列头在帧内发生变化 #${index}`);
    } else if (index === 0) {
      throw new Error(
        `无法解密 USM 视频流（签名 ${signatureName(chunk.signature)}），可能不是零密钥 MPEG-1`,
      );
    }
    if (plain.length < 4 || plain[0] !== 0 || plain[1] !== 0 || plain[2] !== 1)
      throw new Error(`USM 视频帧缺少 MPEG-1 起始码 #${index}`);
    frames.push(plain);
  }
  if (!header) throw new Error("MPEG-1 序列头缺失");
  return { bytes: Buffer.concat(frames), ...header, frames: frames.length };
}
