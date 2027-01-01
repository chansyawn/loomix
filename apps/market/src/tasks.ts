import type { MarketProblem } from "@loomix/schema/market";
import type { RefreshQuery } from "./request.ts";

type Ticket = { automatic: boolean; resume: () => void };
type Result = MarketProblem | undefined;
type Pending = { ticket: Ticket; result: Promise<Result> };

// 同一账号只有一个活动角色。网络请求让出执行权时也不能让另一个任务切服。
// 等待者被唤醒后在自己的请求上下文内发起 I/O，普通报价读取不参与排队。
export class AccountTasks {
  private busy = false;
  private waiting: Ticket[] = [];
  private pending = new Map<string, Pending>();

  private async exclusive<T>(ticket: Ticket, work: () => Promise<T>, onTimeout?: () => T) {
    if (this.busy) {
      const acquired = await new Promise<boolean>((resolve) => {
        let timer: ReturnType<typeof setTimeout> | undefined;
        if (onTimeout) {
          timer = setTimeout(() => {
            const index = this.waiting.indexOf(ticket);
            if (index >= 0) this.waiting.splice(index, 1);
            resolve(false);
          }, 12_000);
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

  refresh(q: RefreshQuery, work: (automatic: boolean) => Promise<Result>): Promise<Result> {
    const id = [q.server, q.category, q.itemId, q.version].join("/");
    const pending = this.pending.get(id);
    if (pending) {
      if (!q.automatic) pending.ticket.automatic = false;
      return pending.result;
    }
    if (this.pending.size >= 8) return Promise.resolve("rate_limited");
    const ticket = { automatic: q.automatic, resume: () => {} };
    const result = this.exclusive<Result>(
      ticket,
      () => work(ticket.automatic),
      () => "rate_limited",
    ).finally(() => this.pending.delete(id));
    this.pending.set(id, { ticket, result });
    return result;
  }
}
