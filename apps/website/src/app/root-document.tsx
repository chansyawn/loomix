import { HeadContent, Scripts } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { site } from "@/features/site-info/site";
import { ThemeModeContext, themeModeScript, useRootThemeMode } from "@/features/theme/theme-mode";
import stylesheet from "./styles.css?url";

export function documentHead() {
  return {
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      { title: site.title },
      { name: "description", content: site.description },
    ],
    links: [
      { rel: "icon", type: "image/png", href: "/logo.png" },
      { rel: "manifest", href: "/manifest.webmanifest" },
      { rel: "apple-touch-icon", sizes: "180x180", href: "/icons/apple-touch-icon.png" },
      { rel: "stylesheet", href: stylesheet },
    ],
  };
}

export function RootDocument({ children }: { children: ReactNode }) {
  const themeMode = useRootThemeMode();

  return (
    <html lang="zh-CN" suppressHydrationWarning>
      <head>
        <HeadContent />
        <meta
          name="theme-color"
          media="(width < 48rem)"
          content="#f2eddd"
          data-theme-color="--background"
          suppressHydrationWarning
        />
        <meta
          name="theme-color"
          media="(width >= 48rem)"
          content="#443f39"
          data-theme-color="--sidebar"
          suppressHydrationWarning
        />
        <script dangerouslySetInnerHTML={{ __html: themeModeScript }} />
      </head>
      <body className="antialiased">
        <ThemeModeContext value={themeMode}>{children}</ThemeModeContext>
        <Scripts />
      </body>
    </html>
  );
}
