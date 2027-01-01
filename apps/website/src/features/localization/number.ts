import { getLocale } from "@/paraglide/runtime.js";

// 固定格式可跨行、跨页面复用，语言在实际渲染时读取。
export function numberFormatter(options?: Intl.NumberFormatOptions) {
  const formats = new Map<string, Intl.NumberFormat>();
  return () => {
    const locale = getLocale();
    let format = formats.get(locale);
    if (!format) {
      format = new Intl.NumberFormat(locale, options);
      formats.set(locale, format);
    }
    return format;
  };
}

export const numbers = numberFormatter();
