function varint(data: Buffer, cursor: { offset: number }): bigint {
  let value = 0n;
  for (let shift = 0n; shift < 64n && cursor.offset < data.length; shift += 7n) {
    const byte = data[cursor.offset++];
    if (shift === 63n && byte > 1) break;
    value |= BigInt(byte & 127) << shift;
    if (byte < 128) return value;
  }
  throw new Error("Invalid protobuf varint");
}

export class Message {
  private readonly fields = new Map<number, (Buffer | bigint)[]>();

  constructor(data: Buffer) {
    const cursor = { offset: 0 };
    while (cursor.offset < data.length) {
      const tag = Number(varint(data, cursor));
      if (tag < 8 || tag > 0xffff_ffff) throw new Error("Invalid protobuf tag");
      const wire = tag % 8;
      const number = Math.floor(tag / 8);
      let value: Buffer | bigint;
      if (wire === 0) {
        value = varint(data, cursor);
      } else {
        let length: number;
        if (wire === 2) length = Number(varint(data, cursor));
        else if (wire === 1 || wire === 5) length = wire === 1 ? 8 : 4;
        else throw new Error(`Unsupported protobuf wire type ${wire}`);
        const end = cursor.offset + length;
        if (end > data.length) throw new Error("Truncated protobuf field");
        value = data.subarray(cursor.offset, end);
        cursor.offset = end;
        if (wire !== 2) continue;
      }
      const values = this.fields.get(number);
      if (values) values.push(value);
      else this.fields.set(number, [value]);
    }
  }

  messages(number: number): Message[] {
    return (this.fields.get(number) ?? []).map((value) => {
      if (!Buffer.isBuffer(value)) throw new Error(`Invalid protobuf message ${number}`);
      return new Message(value);
    });
  }

  private single(number: number) {
    const values = this.fields.get(number);
    if (values && values.length !== 1) throw new Error(`Repeated protobuf field ${number}`);
    return values?.[0];
  }

  message(number: number): Message {
    const value = this.single(number);
    if (!Buffer.isBuffer(value)) throw new Error(`Missing protobuf message ${number}`);
    return new Message(value);
  }

  text(number: number, fallback?: string): string {
    const value = this.single(number);
    if (value === undefined && fallback !== undefined) return fallback;
    if (!Buffer.isBuffer(value)) throw new Error(`Invalid protobuf string ${number}`);
    return value.toString();
  }

  integer(number: number, fallback?: number): number {
    const value = this.single(number);
    if (value === undefined && fallback !== undefined) return fallback;
    if (typeof value !== "bigint" || value > BigInt(Number.MAX_SAFE_INTEGER))
      throw new Error(`Invalid protobuf integer ${number}`);
    return Number(value);
  }
}
