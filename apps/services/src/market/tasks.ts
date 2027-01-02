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

type Ticket = { automatic: boolean; resume: () => void };
type Pending = { ticket: Ticket; result: Promise<RefreshResult> };
const maxPending = 8;
const queueWait = 12_000;
// 队列没有固定释放时间。短暂冷却当前单品，避免重试反复占用网关额度。
const busyRetry = 3000;

// 同一账号只有一个活动角色。网络请求让出执行权时也不能让另一个任务切服。
// 等待者被唤醒后在自己的请求上下文内发起 I/O，普通报价读取不参与排队。
export class AccountTasks {
  private busy = false;
  private waiting: Ticket[] = [];
  private pending = new Map<string, Pending>();

  private async exclusive<T>(
    ticket: Ticket,
    work: () => Promise<T>,
    onTimeout?: () => T,
    wait = queueWait,
  ) {
    if (this.busy) {
      const acquired = await new Promise<boolean>((resolve) => {
        let timer: ReturnType<typeof setTimeout> | undefined;
        if (onTimeout) {
          timer = setTimeout(() => {
            const index = this.waiting.indexOf(ticket);
            if (index >= 0) this.waiting.splice(index, 1);
            resolve(false);
          }, wait);
        }
        ticket.resume = () => {
          clearTimeout(timer);
          resolve(true);
        };
        this.waiting.push(ticket);
      });
      if (!acquired && onTimeout) return onTimeout();
    }
    this.busy = true;
    try {
      return await work();
    } finally {
      const i = this.waiting.findIndex((t) => !t.automatic);
      const [next] = this.waiting.splice(Math.max(i, 0), 1);
      this.busy = !!next;
      next?.resume();
    }
  }

  scheduled<T>(work: () => Promise<T>) {
    return this.exclusive({ automatic: false, resume: () => {} }, work);
  }

  refresh(
    q: RefreshQuery,
    work: (automatic: boolean) => Promise<RefreshResult>,
    deadline = Infinity,
  ): Promise<RefreshResult> {
    const id = [q.server, q.category, q.itemId, q.version].join("/");
    const pending = this.pending.get(id);
    if (pending) {
      if (!q.automatic) pending.ticket.automatic = false;
      return pending.result;
    }
    if (this.pending.size >= maxPending)
      return Promise.resolve({ reason: "queue_full", retryAt: Date.now() + busyRetry });
    const wait = Math.min(queueWait, deadline - Date.now());
    const timeout = () => ({ reason: "queue_timeout" as const, retryAt: Date.now() + busyRetry });
    if (wait <= 0) return Promise.resolve(timeout());
    const ticket = { automatic: q.automatic, resume: () => {} };
    const result = this.exclusive<RefreshResult>(
      ticket,
      () => work(ticket.automatic),
      timeout,
      wait,
    ).finally(() => this.pending.delete(id));
    this.pending.set(id, { ticket, result });
    return result;
  }
}
