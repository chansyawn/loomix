import { getLocale } from "@/paraglide/runtime.js";

const projectId = "cmxh85c6k06dz0knuj63c9iiv";
const sdkUrl = "https://cdn.userjot.com/sdk/v3/uj.js";

type Theme = "light" | "dark";

type UserJot = {
  init: (
    id: string,
    options: {
      locale: string;
      pageContext: "path";
      widget: { launcher: false; whispers: false; theme: Theme };
    },
  ) => Promise<{ status: string }>;
  getState: () => { status: string; widget: { open: boolean } };
  setTheme: (theme: Theme) => void;
  setLocale: (locale: string) => Promise<void>;
  open: (target: { to: "home" }) => Promise<void>;
};

function widgetLocale() {
  const locale = getLocale();
  if (locale === "zh-Hans" || locale === "zh-Hant") return "zh";
  return ["de", "es", "fr", "it", "pt", "ru"].includes(locale) ? locale : "en";
}

export function feedbackCommunity() {
  // 公开社区仅启用了中文和英文，Widget 可独立指定语言。
  return widgetLocale() === "zh" ? "https://loomix.userjot.com/" : "https://loomix.userjot.com/en";
}

async function prepareWidget() {
  await import(/* @vite-ignore */ sdkUrl);
  const { uj } = window as Window & { uj?: UserJot };
  if (!uj) throw new Error("UserJot SDK 加载失败");

  const theme = document.documentElement.classList.contains("dark") ? "dark" : "light";
  const locale = widgetLocale();
  if (uj.getState().status === "ready") {
    uj.setTheme(theme);
    await uj.setLocale(locale);
  } else {
    const state = await uj.init(projectId, {
      locale,
      pageContext: "path",
      widget: { launcher: false, whispers: false, theme },
    });
    // 网络错误也会正常返回状态。
    if (state.status !== "ready") throw new Error("UserJot 初始化失败");
  }
  return uj;
}

export async function openFeedback(closeDrawer: () => void) {
  let timer: number | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = window.setTimeout(() => reject(new Error("UserJot 加载超时")), 10000);
  });
  try {
    const widget = await Promise.race([prepareWidget(), timeout]);
    closeDrawer();
    await Promise.race([widget.open({ to: "home" }), timeout]);
    if (!widget.getState().widget.open) throw new Error("UserJot 首页打开失败");
  } catch {
    window.location.assign(feedbackCommunity());
  } finally {
    window.clearTimeout(timer);
  }
}
