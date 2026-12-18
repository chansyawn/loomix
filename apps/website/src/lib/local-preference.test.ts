import { describe, expect, it } from "vite-plus/test";
import { z } from "zod";
import { createLocalPreference, type PreferenceStorage } from "./local-preference";

function encoded(value: unknown, version = 1) {
  return JSON.stringify({ version, value });
}

function preference(adapter: PreferenceStorage, version = 1) {
  return createLocalPreference(
    {
      key: "test",
      schema: z.enum(["grid", "table"]),
      defaultValue: "grid",
      version,
    },
    adapter,
  );
}

function storage(initial: string | null = null) {
  let value = initial;
  let listener: (() => void) | undefined;
  const adapter: PreferenceStorage = {
    read: () => value,
    write: (next) => {
      value = next;
    },
    subscribe: (next) => {
      listener = next;
      return () => {
        listener = undefined;
      };
    },
  };
  return {
    adapter,
    read: () => value,
    externalChange: (next: string | null) => {
      value = next;
      listener?.();
    },
  };
}

describe("本地偏好", () => {
  it("创建时拒绝非法版本和不符合约束的默认值", () => {
    const saved = storage();
    expect(() => preference(saved.adapter, 0)).toThrow(z.ZodError);
    expect(() =>
      createLocalPreference(
        { key: "test", version: 1, schema: z.number().positive(), defaultValue: -1 },
        saved.adapter,
      ),
    ).toThrow(z.ZodError);
  });

  it("非法写入不会改变快照、持久化数据或通知订阅者", () => {
    const saved = storage();
    const store = createLocalPreference(
      { key: "test", version: 1, schema: z.number().positive(), defaultValue: 1 },
      saved.adapter,
    );
    store.set(2);
    const received: number[] = [];
    const stop = store.subscribe(() => received.push(store.getSnapshot()));
    expect(() => store.set(-1)).toThrow(z.ZodError);
    expect(store.getSnapshot()).toBe(2);
    expect(saved.read()).toBe(encoded(2));
    expect(received).toEqual([]);
    stop();
  });

  it("无效数据回退默认值，服务端不使用浏览器偏好", () => {
    for (const invalid of [
      null,
      "invalid",
      '"table"',
      "42",
      "[]",
      "{}",
      encoded("map"),
      encoded("table", 0),
    ])
      expect(preference(storage(invalid).adapter).getSnapshot()).toBe("grid");
    const store = preference(storage(encoded("table")).adapter);
    expect(store.getSnapshot()).toBe("table");
    expect(store.getServerSnapshot()).toBe("grid");
  });
  it("布尔值可以持久化和单独重置", () => {
    const saved = storage();
    const store = createLocalPreference(
      { key: "test", version: 1, schema: z.boolean(), defaultValue: true },
      saved.adapter,
    );
    store.set(false);
    expect(saved.read()).toBe(encoded(false));
    store.reset();
    expect(saved.read()).toBeNull();
    expect(store.getSnapshot()).toBe(true);
  });
  it("主动写入通知所有订阅者", () => {
    const saved = storage();
    const store = preference(saved.adapter);
    const first: unknown[] = [];
    const second: unknown[] = [];
    const unsubscribe = store.subscribe(() => first.push(store.getSnapshot()));
    const stop = store.subscribe(() => second.push(store.getSnapshot()));
    store.set("table");
    expect(saved.read()).toBe(encoded("table"));
    expect(first).toEqual(["table"]);
    expect(second).toEqual(["table"]);
    unsubscribe();
    store.set("grid");
    expect(first).toEqual(["table"]);
    expect(second).toEqual(["table", "grid"]);
    stop();
  });

  it("同步其他标签页的变更和删除，新会话恢复偏好", () => {
    const saved = storage(encoded("grid"));
    const store = preference(saved.adapter);
    const received: unknown[] = [];
    const stop = store.subscribe(() => received.push(store.getSnapshot()));
    saved.externalChange(encoded("table"));
    expect(received).toEqual(["table"]);
    saved.externalChange(null);
    expect(received).toEqual(["table", "grid"]);
    saved.externalChange("broken");
    expect(store.getSnapshot()).toBe("grid");
    stop();
    store.set("table");
    expect(preference(saved.adapter).getSnapshot()).toBe("table");
  });

  it("存储不可用时仍能使用内存偏好", () => {
    const saved = storage();
    const adapter = {
      ...saved.adapter,
      read: () => {
        throw new Error("blocked");
      },
      write: () => {
        throw new Error("quota");
      },
    };
    const store = preference(adapter);
    expect(store.getSnapshot()).toBe("grid");
    const stop = store.subscribe(() => {});
    store.set("table");
    expect(store.getSnapshot()).toBe("table");
    stop();
    const unsubscribe = store.subscribe(() => {});
    expect(store.getSnapshot()).toBe("table");
    unsubscribe();
  });

  it("重新订阅不会丢失写入失败的偏好", () => {
    const saved = storage(encoded("grid"));
    const store = preference({
      ...saved.adapter,
      write: () => {
        throw new Error("quota");
      },
    });
    const stop = store.subscribe(() => {});
    store.set("table");
    stop();
    const unsubscribe = store.subscribe(() => {});
    expect(store.getSnapshot()).toBe("table");
    expect(saved.read()).toBe(encoded("grid"));
    unsubscribe();
    saved.externalChange(null);
    expect(store.getSnapshot()).toBe("grid");
  });

  it("读取旧版本只回退默认值，主动设置后才覆盖", () => {
    const saved = storage(encoded("table"));
    const store = preference(saved.adapter, 2);
    expect(store.getSnapshot()).toBe("grid");
    expect(saved.read()).toBe(encoded("table"));
    store.set("table");
    expect(saved.read()).toBe(encoded("table", 2));
  });

  it("存储恢复后保留内存选择，外部变更和主动写入仍生效", () => {
    const saved = storage(encoded("grid"));
    let blocked = true;
    const store = preference({
      ...saved.adapter,
      read: () => {
        if (blocked) throw new Error("blocked");
        return saved.read();
      },
    });
    store.set("table");
    blocked = false;
    expect(store.getSnapshot()).toBe("table");
    const stop = store.subscribe(() => {});
    expect(store.getSnapshot()).toBe("table");
    saved.externalChange(null);
    expect(store.getSnapshot()).toBe("grid");
    store.set("table");
    expect(saved.read()).toBe(encoded("table"));
    stop();
  });

  it("新版数据到达后旧标签页只在内存切换和重置", () => {
    const saved = storage(encoded("table"));
    const store = preference(saved.adapter);
    const stop = store.subscribe(() => {});
    const future = encoded("table", 2);
    saved.externalChange(future);
    expect(store.getSnapshot()).toBe("grid");
    store.set("table");
    expect(store.getSnapshot()).toBe("table");
    expect(saved.read()).toBe(future);
    store.reset();
    expect(store.getSnapshot()).toBe("grid");
    expect(saved.read()).toBe(future);
    stop();
  });

  it("未收到同步事件时也不会覆盖其他标签页的新版本", () => {
    const saved = storage();
    const older = preference(saved.adapter);
    const stop = older.subscribe(() => {});
    preference(saved.adapter, 2).set("table");
    older.set("grid");
    expect(saved.read()).toBe(encoded("table", 2));
    stop();
  });
});
