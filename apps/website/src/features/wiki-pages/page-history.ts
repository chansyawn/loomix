// 只在页面会话内按浏览记录保存。重复打开同一地址也有各自的阅读位置。
export function createPageHistory<Value>() {
  const entries = new Map<string, Value>();
  return {
    get: (id: string | undefined) => (id ? entries.get(id) : undefined),
    set(id: string | undefined, value: Value) {
      if (!id) return;
      entries.set(id, value);
      if (entries.size > 100) entries.delete(entries.keys().next().value!);
    },
    delete(id: string | undefined) {
      if (id) entries.delete(id);
    },
  };
}
