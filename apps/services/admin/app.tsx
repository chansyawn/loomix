import { useEffect, useRef, useState } from "react";
import type { AccountChange } from "../src/market/admin.ts";
import { AccountDialog, type Editor } from "./account-dialog.tsx";
import { PlatformAccounts } from "./market.tsx";
import { changeAccount, load, message } from "./api.ts";

export function Admin() {
  const [data, setData] = useState<Awaited<ReturnType<typeof load>>>();
  const [editor, setEditor] = useState<Editor>();
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>();
  const [notice, setNotice] = useState<string>();
  const latest = useRef<AbortController | null>(null);

  async function refresh(show = true) {
    latest.current?.abort();
    const controller = new AbortController();
    latest.current = controller;
    setLoading(show);
    try {
      const next = await load(controller.signal);
      if (!controller.signal.aborted) {
        setData(next);
        setError(undefined);
      }
    } catch (reason) {
      if (!controller.signal.aborted) setError(message(reason));
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }

  useEffect(() => {
    void refresh();
    return () => latest.current?.abort();
  }, []);
  useEffect(() => {
    if (editor || saving || loading) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) void refresh(false);
    }, 60_000);
    return () => window.clearInterval(timer);
  }, [editor, saving, loading]);

  function edit(next?: Editor) {
    latest.current?.abort();
    setEditor(next);
    setNotice(undefined);
    setError(undefined);
  }

  async function submit(change: AccountChange) {
    latest.current?.abort();
    setSaving(true);
    setNotice(undefined);
    setError(undefined);
    try {
      await changeAccount(change);
      setEditor(undefined);
      setNotice(
        { add: "账号已添加", edit: "账号已更新", delete: "账号已删除", verify: "账号验证通过" }[
          change.action
        ],
      );
      await refresh(false);
    } catch (reason) {
      if (!editor) await refresh(false);
      setError(message(reason));
    } finally {
      setSaving(false);
    }
  }

  const busy = loading || saving;
  return (
    <>
      <header className="bar">
        <strong>种星手帐管理后台</strong>
        {data && (
          <div className="actions">
            <span>{data.email ?? "本地开发"}</span>
            {data.email && <a href="/cdn-cgi/access/logout">退出登录</a>}
          </div>
        )}
      </header>
      <main aria-busy={busy}>
        <div className="bar">
          <h1>市集账号</h1>
          <div className="actions">
            <span role="status">{saving ? "正在处理…" : notice}</span>
            <button
              disabled={busy}
              onClick={() => {
                setNotice(undefined);
                void refresh();
              }}
            >
              {loading ? "刷新中…" : "刷新状态"}
            </button>
          </div>
        </div>
        {!editor && error && <p role="alert">{error}</p>}
        {data?.platforms[0]?.demo && <p>演示模式仅供预览。请使用 live 模式管理本地账号。</p>}
        {data?.platforms.map((platform) => (
          <PlatformAccounts
            key={platform.platform}
            data={platform}
            open={edit}
            busy={busy}
            submit={submit}
          />
        ))}
      </main>
      {editor && (
        <AccountDialog
          editor={editor}
          busy={saving}
          close={() => edit()}
          error={error}
          submit={submit}
        />
      )}
    </>
  );
}
