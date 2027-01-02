# 管理后台

`admin.loomix.fun` 使用独立的 `loomix-admin` Worker。当前首页和 `/market` 都显示[市集账号](../market/README.md#维护账号)。在根目录运行 `vp run dev` 打开[本地后台](http://localhost:3251/market)。本地只接受 `http://localhost:3251`，使用和网站相同的本地市集实例。[开发模式和密钥](../market/README.md#本地联调)由市集维护。

## 登录与授权

在发布前完成以下配置。实际发布入口见[后台发布](../../DEPLOYMENT.md#后台发布)。

1. 在 Cloudflare One 确认团队域名，形如 `<team>.cloudflareaccess.com`。按[官方指南](https://developers.cloudflare.com/cloudflare-one/integrations/identity-providers/github/)用个人 GitHub 账号注册 OAuth App。主页填 `https://<team>.cloudflareaccess.com`，回调地址填 `https://<team>.cloudflareaccess.com/cdn-cgi/access/callback`。将 Client ID 和 Client Secret 配入 Access 的 GitHub 登录方式，应用代码和 GitHub Actions 无需保存它们。
2. 新建一个 Self-hosted 应用，覆盖 `admin.loomix.fun` 的所有路径。登录方式仅选 GitHub，启用自动跳转。Allow 策略用 Emails 明确列出管理员邮箱，并核对 GitHub 实际返回的邮箱。不要添加 Everyone、Bypass 或其他宽泛授权。获得访问权的用户能管理全部后台功能。
3. 使用应用的 Application Audience (AUD) 和团队域名配置发布变量。保持应用使用 RS256 签名。生产入口在返回页面、静态资源或 API 数据前[验证 Access JWT](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/)，校验签名、签发者、受众、有效期和用户身份。未配置时拒绝访问。退出登录使用 [Access 注销地址](https://developers.cloudflare.com/cloudflare-one/access-controls/access-settings/session-management/)。
4. 首次上线用未登录窗口检查首页和 `/api/me` 都会跳转到 GitHub，确认非白名单账号被拒绝。用获准的个人账号登录，检查显示的邮箱、账号管理及注销。

## 扩展

[生产入口](server/index.ts)和[本地入口](server/local.ts)共用[请求处理](server/api.ts)。`GET /api/me` 返回管理员邮箱，本地返回 `null`。市集管理 API 位于 `/api/market/accounts`，通过具名 Service Binding 调用 [MarketAdmin](../market/src/index.ts)。用户输入只在同源请求正文传递，禁止记录请求正文、凭据或上游异常原文。

页面用 React 管理状态，使用原生 HTML 控件和[独立样式](src/styles.css)，不引用网站源码或静态资源。新功能沿用同一域名和登录入口，按业务增加页面路径、`/api/<模块>` 和必要的后台绑定。公开网站不绑定后台入口。运行 `vp run admin#test` 检查权限和接口，`vp run admin#build` 构建并预演部署。
