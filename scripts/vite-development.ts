import { fileURLToPath } from "node:url";

// 同一工作区的两个 Vite 服务只发现彼此注册的 Worker。
export const registryPath = fileURLToPath(
  new URL("../apps/services/.wrangler/dev-registry", import.meta.url),
);

// 两端的 Vite 根目录都能访问工作区内的文件，显式排除本机会话与开发状态。
export const localDeny = [
  ".env",
  ".env.*",
  "*.{crt,pem}",
  "**/.git/**",
  ".dev.vars*",
  "**/.wrangler/**",
];
