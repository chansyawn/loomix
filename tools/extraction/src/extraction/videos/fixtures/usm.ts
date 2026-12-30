import { usmVideoMasks } from "../usm.ts";

const signatures = {
  crid: 0x43524944,
  sfv: 0x40534656,
  sfa: 0x40534641,
} as const;

export function maskUsmVideoPayload(payload: Uint8Array, masks = usmVideoMasks()): Buffer {
  const plain = Buffer.from(payload);
  const data = Buffer.from(payload);
  const size = data.length - 0x40;
  if (size < 0x200) return data;
  const headMask = Uint8Array.from(masks.mask1);
  const nextMask = new Uint8Array(0x20);
  for (let block = 0; block < 0x100 / 0x20; block++) {
    const start = 0x40 + block * 0x20;
    const reference = start + 0x100;
    for (let index = 0; index < 0x20; index++)
      nextMask[index] = headMask[index]! ^ plain[reference + index]!;
    for (let index = 0; index < 0x20; index++)
      data[start + index] = plain[start + index]! ^ nextMask[index]!;
    headMask.set(nextMask);
  }
  const mask = Uint8Array.from(masks.mask2);
  const firstSize = size - 0x100;
  const fullBlocks = Math.floor(firstSize / 0x20);
  const tailSize = firstSize % 0x20;
  let position = 0x40 + 0x100;
  for (let block = 0; block < fullBlocks; block++, position += 0x20) {
    for (let index = 0; index < 0x20; index++) {
      data[position + index] = plain[position + index]! ^ mask[index]!;
      mask[index] = plain[position + index]! ^ masks.mask2[index]!;
    }
  }
  for (let index = 0; index < tailSize; index++)
    data[position + index] = plain[position + index]! ^ mask[index & 0x1f]!;
  return data;
}

export function usmChunk(
  signature: number,
  dataType: number,
  payload: Buffer,
  options: { chno?: number; padding?: number; frameTime?: number; frameRate?: number } = {},
): Buffer {
  const dataOffset = 24;
  const padding = options.padding ?? 0;
  const dataSize = dataOffset + payload.length + padding;
  const header = Buffer.alloc(32);
  header.writeUInt32BE(signature, 0);
  header.writeUInt32BE(dataSize, 4);
  header[9] = dataOffset;
  header.writeUInt16BE(padding, 10);
  header[12] = options.chno ?? 0;
  header[15] = dataType;
  header.writeUInt32BE(options.frameTime ?? 0, 16);
  header.writeUInt32BE(options.frameRate ?? 3000, 20);
  return Buffer.concat([header, payload, Buffer.alloc(padding)]);
}

export function mpeg1SequenceHeader(width = 984, height = 544, rateCode = 5): Buffer {
  const header = Buffer.alloc(0x300);
  header.writeUInt32BE(0x000001b3, 0);
  header[4] = width >> 4;
  header[5] = ((width & 0x0f) << 4) | (height >> 8);
  header[6] = height & 0xff;
  header[7] = (1 << 4) | rateCode;
  return header;
}

export function mpeg1PictureFrame(length = 0x300, fill = 0x11): Buffer {
  const frame = Buffer.alloc(length, fill);
  frame.writeUInt32BE(0x00000100, 0);
  return frame;
}

export function syntheticUsm(
  options: {
    frames?: Buffer[];
    audio?: boolean;
    padding?: number;
    rateCode?: number;
    width?: number;
    height?: number;
  } = {},
): Buffer {
  const frames = options.frames ?? [
    mpeg1SequenceHeader(options.width, options.height, options.rateCode),
    mpeg1PictureFrame(0x300, 0x11),
    mpeg1PictureFrame(120, 0x33),
  ];
  const chunks: Buffer[] = [
    usmChunk(signatures.crid, 1, Buffer.from("CRID metadata")),
    usmChunk(signatures.sfv, 1, Buffer.alloc(200, 0x22)),
  ];
  if (options.audio) chunks.push(usmChunk(signatures.sfa, 0, Buffer.alloc(64, 0x44), { chno: 1 }));
  for (const [index, frame] of frames.entries()) {
    const large = frame.length - 0x40 >= 0x200;
    const payload = large ? maskUsmVideoPayload(frame) : frame;
    chunks.push(
      usmChunk(signatures.sfv, 0, payload, {
        padding: options.padding ?? index % 3,
        frameTime: index * 100,
      }),
    );
  }
  return Buffer.concat(chunks);
}
