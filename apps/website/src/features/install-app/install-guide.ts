import { m } from "@/paraglide/messages.js";
export const installGuides = {
  desktopChrome: {
    get label() {
      return m.desktop_chrome();
    },
    get steps() {
      return m.install_chrome();
    },
  },
  android: {
    label: "Android Chrome",
    get steps() {
      return m.install_android();
    },
  },
  ios: {
    get label() {
      return m.safari_iphone();
    },
    get steps() {
      return m.install_ios();
    },
  },
  macSafari: {
    label: "Mac Safari",
    get steps() {
      return m.install_mac();
    },
  },
};

export type InstallGuidePlatform = keyof typeof installGuides;

export function detectInstallGuidePlatform({
  userAgent,
  maxTouchPoints,
}: Pick<Navigator, "userAgent" | "maxTouchPoints">): InstallGuidePlatform | null {
  const isMac = /Macintosh/.test(userAgent);

  if (/iPhone|iPad|iPod/.test(userAgent) || (isMac && maxTouchPoints > 1)) return "ios";
  if (/Android/.test(userAgent)) return "android";
  if (isMac) {
    const isChrome = /Chrome\//.test(userAgent) && !/Edg\/|OPR\//.test(userAgent);
    return isChrome ? "desktopChrome" : "macSafari";
  }
  if (/Windows NT|Linux|CrOS/.test(userAgent)) return "desktopChrome";
  return null;
}
