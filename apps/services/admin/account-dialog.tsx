import { useLayoutEffect, useRef, type FormEvent } from "react";
import type { AccountChange, AccountView, Platform } from "../src/market/admin.ts";
import { platformNames, servers } from "./labels.ts";

export type Editor =
  | { action: "add"; platform: Platform }
  | { action: "edit" | "delete" | "disable"; platform: Platform; account: AccountView };

type Props = {
  editor: Editor;
  busy: boolean;
  error?: string;
  close: () => void;
  submit: (change: AccountChange) => void;
};

export function AccountDialog({ editor, busy, error, close, submit }: Props) {
  const { action, platform } = editor;
  const account = editor.action === "add" ? undefined : editor.account;
  const editing = action === "add" || action === "edit";
  const title = {
    add: "添加" + platformNames[platform] + "账号",
    edit: "编辑" + platformNames[platform] + "账号",
    delete: "删除账号",
    disable: "停用账号",
  }[action];
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    if (editor.action === "delete") return submit({ action: "delete", id: editor.account.id });
    if (editor.action === "disable")
      return submit({ action: "edit", id: editor.account.id, data: { enabled: false } });
    const form = event.currentTarget;
    const label = form.querySelector<HTMLInputElement>("[name=label]")!.value.trim();
    const field = form.querySelector<HTMLInputElement>("[name=cookie]")!;
    const cookie = field.value;
    field.value = "";
    if (editor.action === "add") submit({ action: "add", data: { platform, label, cookie } });
    else
      submit({ action: "edit", id: editor.account.id, data: { label, ...(cookie && { cookie }) } });
  }
  return (
    <dialog
      ref={dialog}
      aria-labelledby="account-title"
      aria-describedby="account-help"
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) close();
      }}
    >
      <form method="dialog" onSubmit={onSubmit} autoComplete="off">
        <h2 id="account-title">{title}</h2>
        {editing ? (
          <>
            <label>
              账号备注
              <input
                name="label"
                required
                maxLength={48}
                defaultValue={account?.label}
                placeholder="例如，日常采集"
                disabled={busy}
              />
            </label>
            <label>
              {account ? "更换 Cookie" : "Cookie"}
              <input
                type="password"
                name="cookie"
                required={!account}
                autoComplete="new-password"
                autoCapitalize="none"
                spellCheck={false}
                maxLength={16384}
                placeholder={account ? "留空保留当前会话" : "粘贴单行 Cookie 值"}
                disabled={busy}
              />
            </label>
            <p id="account-help">
              请使用已登录{platform === "cn" ? "米游社" : "HoYoLAB"}的专用账号，仅粘贴请求头中的
              Cookie 值。验证通过后加密保存，原文不可查看。
            </p>
          </>
        ) : (
          <p id="account-help">
            确认{action === "delete" ? "删除" : "停用"}「{account?.label}」？
            {action === "delete" ? "登录会话也会删除。" : "重新启用时会验证已保存的登录会话。"}
            {!!account?.exclusive.length && (
              <strong className="danger">{servers(account.exclusive)}的本轮报价将被清空。</strong>
            )}
          </p>
        )}
        {error && <p role="alert">{error}</p>}
        <div className="actions">
          <button type="button" onClick={close} disabled={busy}>
            取消
          </button>
          <button type="submit" className={editing ? "primary" : "danger"} disabled={busy}>
            {busy ? "正在处理…" : action === "add" ? "验证并添加" : editing ? "保存" : title}
          </button>
        </div>
      </form>
    </dialog>
  );
}
