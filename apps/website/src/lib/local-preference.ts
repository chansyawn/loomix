import { z } from "zod";

const storedPreference = z.object({ version: z.int().positive(), value: z.unknown() });

interface PreferenceOptions<Value> {
  key: string;
  schema: z.ZodType<Value>;
  defaultValue: NoInfer<Value>;
  version?: number;
}

export interface LocalPreference<Value> {
  getSnapshot: () => Value;
  getServerSnapshot: () => Value;
  set: (value: Value) => void;
  reset: () => void;
  subscribe: (listener: () => void) => () => void;
}

function decode(raw: string | null) {
  if (raw === null) return;
  try {
    return storedPreference.parse(JSON.parse(raw));
  } catch {
    return;
  }
}

export interface PreferenceStorage {
  read: () => string | null;
  write: (value: string | null) => void;
  subscribe: (listener: () => void) => () => void;
}

function browserStorage(key: string): PreferenceStorage {
  return {
    read: () => (typeof window === "undefined" ? null : window.localStorage.getItem(key)),
    write: (value) => {
      if (value === null) window.localStorage.removeItem(key);
      else window.localStorage.setItem(key, value);
    },
    subscribe: (listener) => {
      const onStorage = (event: StorageEvent) => {
        if ((event.key === key || event.key === null) && event.storageArea === window.localStorage)
          listener();
      };
      window.addEventListener("storage", onStorage);
      return () => window.removeEventListener("storage", onStorage);
    },
  };
}

export function createLocalPreference<Value>(
  { key, schema, defaultValue: initial, version = 1 }: PreferenceOptions<Value>,
  storage = browserStorage(key),
): LocalPreference<Value> {
  storedPreference.shape.version.parse(version);
  const defaultValue = schema.parse(initial);
  const listeners = new Set<() => void>();
  let snapshot = defaultValue;
  let unsubscribe: (() => void) | undefined;
  let lastRaw: string | null | undefined;
  let readBlocked = false;

  function persist(reset: boolean) {
    readBlocked = true;
    try {
      lastRaw = storage.read();
      readBlocked = false;
      const stored = decode(lastRaw);
      if (stored && stored.version > version) return;
      const raw = reset ? null : JSON.stringify({ version, value: snapshot });
      storage.write(raw);
      lastRaw = raw;
    } catch {
      return;
    }
  }

  function read(external = false) {
    if (readBlocked && !external) return;
    let raw: string | null;
    try {
      raw = storage.read();
    } catch {
      return;
    }
    if (!readBlocked && raw === lastRaw) return;
    readBlocked = false;
    lastRaw = raw;
    const stored = decode(raw);
    snapshot = defaultValue;
    if (stored?.version !== version) return;
    const result = schema.safeParse(stored.value);
    if (result.success) snapshot = result.data;
  }
  function notify() {
    for (const listener of listeners) listener();
  }
  function write(value: Value, reset = false) {
    snapshot = value;
    persist(reset);
    notify();
  }
  return {
    getSnapshot: () => {
      if (!unsubscribe) read();
      return snapshot;
    },
    getServerSnapshot: () => defaultValue,
    set: (value: Value) => write(schema.parse(value)),
    reset: () => write(defaultValue, true),
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      if (!unsubscribe) {
        unsubscribe = storage.subscribe(() => {
          read(true);
          notify();
        });
        read();
      }
      return () => {
        listeners.delete(listener);
        if (!listeners.size) {
          unsubscribe?.();
          unsubscribe = undefined;
        }
      };
    },
  };
}
