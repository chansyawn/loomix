import type { RefreshQuery } from "@loomix/schema/market/request";

export type RefreshLimit = {
  reason: "item" | "platform" | "backoff" | "queue_full" | "queue_timeout";
  retryAt: number;
};
export type RefreshResult =
  | "disabled"
  | "unavailable"
  | "refresh_required"
  | RefreshLimit
  | undefined;

const maxPending = 8;
const queueWait = 12_000;
// 队列没有固定释放时间。短暂冷却当前单品，避免重试反复占用网关额度。
const busyRetry = 3000;

// 同一账号只有一个活动角色。网络请求让出执行权时也不能让另一个任务切服。
// 等待者被唤醒后在自己的请求上下文内发起 I/O，普通报价读取不参与排队。
export class AccountTasks {
  private busy = false;
  private waiting: (() => void)[] = [];
  private pending = new Map<string, Promise<RefreshResult>>();

  private async exclusive<T>(work: () => Promise<T>, onTimeout?: () => T, wait = queueWait) {
    if (this.busy) {
      const acquired = await new Promise<boolean>((resolve) => {
        let timer: ReturnType<typeof setTimeout> | undefined;
        if (onTimeout) {
          timer = setTimeout(() => {
            const index = this.waiting.indexOf(resume);
            if (index >= 0) this.waiting.splice(index, 1);
            resolve(false);
          }, wait);
        }
        const resume = () => {
          clearTimeout(timer);
          resolve(true);
        };
        this.waiting.push(resume);
      });
      if (!acquired && onTimeout) return onTimeout();
    }
    this.busy = true;
    try {
      return await work();
    } finally {
      const next = this.waiting.shift();
      this.busy = !!next;
      next?.();
    }
  }

  scheduled<T>(work: () => Promise<T>) {
    return this.exclusive(work);
  }

  refresh(
    q: RefreshQuery,
    work: () => Promise<RefreshResult>,
    deadline = Infinity,
  ): Promise<RefreshResult> {
    const id = [q.server, q.category, q.itemId, q.version].join("/");
    const pending = this.pending.get(id);
    if (pending) return pending;
    if (this.pending.size >= maxPending)
      return Promise.resolve({ reason: "queue_full", retryAt: Date.now() + busyRetry });
    const wait = Math.min(queueWait, deadline - Date.now());
    const timeout = () => ({ reason: "queue_timeout" as const, retryAt: Date.now() + busyRetry });
    if (wait <= 0) return Promise.resolve(timeout());
    const result = this.exclusive<RefreshResult>(work, timeout, wait).finally(() =>
      this.pending.delete(id),
    );
    this.pending.set(id, result);
    return result;
  }
}
