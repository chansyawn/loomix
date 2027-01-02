import type { AccountChange, AccountView, PlatformView } from "../src/market/admin.ts";
import type { Editor } from "./account-dialog.tsx";
import { platformNames, servers } from "./labels.ts";

const dateTime = new Intl.DateTimeFormat("zh-CN", {
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

function status(account: AccountView) {
  if (!account.enabled) return "已停用";
  if (account.paused) return <strong className="danger">需重新登录</strong>;
  if (!account.servers.length) return "无可用角色";
  if (account.error === "unavailable") return <span className="danger">请求异常</span>;
  return account.assigned.length ? "在用" : "备用";
}

function coverage({ servers: available, assigned }: AccountView) {
  if (!assigned.length) return servers(available) || "—";
  const backup = available.filter((server) => !assigned.includes(server));
  return (
    <>
      {servers(assigned)}
      {!!backup.length && <small>可接管 {servers(backup)}</small>}
    </>
  );
}

type Props = {
  data: PlatformView;
  busy: boolean;
  open: (editor: Editor) => void;
  submit: (change: AccountChange) => void;
};

export function PlatformAccounts({ data, busy, open, submit }: Props) {
  const { platform, accounts, backoffUntil, demo } = data;
  const blocked = !!backoffUntil && backoffUntil > Date.now();
  return (
    <section>
      <div className="bar">
        <h2 id={platform}>
          {platformNames[platform]} <small>{platform === "cn" ? "米游社" : "HoYoLAB"}</small>
        </h2>
        {!demo && (
          <button onClick={() => open({ action: "add", platform })} disabled={busy || blocked}>
            添加账号
          </button>
        )}
      </div>
      {blocked && <p role="status">平台限流，{dateTime.format(backoffUntil)} 后恢复采集。</p>}
      {!accounts.length ? (
        <p>还没有{platformNames[platform]}账号。添加后会自动识别可用区服。</p>
      ) : (
        <table aria-labelledby={platform}>
          <thead>
            <tr>
              <th scope="col">账号备注</th>
              <th scope="col">状态</th>
              <th scope="col">区服</th>
              <th scope="col">最近采集</th>
              <th scope="col">最近验证</th>
              {!demo && (
                <>
                  <th scope="col">启用</th>
                  <th scope="col">操作</th>
                </>
              )}
            </tr>
          </thead>
          <tbody>
            {accounts.map((account) => {
              const { id, enabled, label, verifiedAt, lastSuccessAt } = account;
              return (
                <tr key={id}>
                  <th scope="row">{label}</th>
                  <td className="state">{status(account)}</td>
                  <td className="regions" data-label="区服">
                    <div>{coverage(account)}</div>
                  </td>
                  <td data-label="最近采集">
                    {lastSuccessAt ? dateTime.format(lastSuccessAt) : "—"}
                  </td>
                  <td data-label="最近验证">{verifiedAt ? dateTime.format(verifiedAt) : "—"}</td>
                  {!demo && (
                    <>
                      <td>
                        <label className="toggle">
                          <input
                            type="checkbox"
                            aria-label={"启用" + label}
                            checked={enabled}
                            disabled={busy || (!enabled && blocked)}
                            onChange={() =>
                              enabled
                                ? open({ action: "disable", platform, account })
                                : submit({ action: "edit", id, data: { enabled: true } })
                            }
                          />
                          <span>启用</span>
                        </label>
                      </td>
                      <td>
                        <div className="actions">
                          <button
                            disabled={busy || blocked}
                            onClick={() => submit({ action: "verify", id })}
                          >
                            验证
                          </button>
                          <button
                            disabled={busy}
                            onClick={() => open({ action: "edit", platform, account })}
                          >
                            编辑
                          </button>
                          <button
                            className="danger"
                            disabled={busy}
                            onClick={() => open({ action: "delete", platform, account })}
                          >
                            删除
                          </button>
                        </div>
                      </td>
                    </>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </section>
  );
}
