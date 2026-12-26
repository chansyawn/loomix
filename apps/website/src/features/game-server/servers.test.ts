import { expect, test } from "vite-plus/test";
import { suggestedServer } from "./servers";

test("简体中文默认国服，其他语言按设备时区推荐国际服", () => {
  expect(suggestedServer("zh-Hans", "America/New_York")).toBe("cn");
  expect(suggestedServer("en", "America/Los_Angeles")).toBe("america");
  expect(suggestedServer("ja", "Europe/London")).toBe("europe");
  expect(suggestedServer("zh-Hant", "Asia/Taipei")).toBe("tw-hk-mo");
  expect(suggestedServer("en", "Asia/Hong_Kong")).toBe("tw-hk-mo");
  expect(suggestedServer("pt", "Asia/Macau")).toBe("tw-hk-mo");
  expect(suggestedServer("ko", "Asia/Seoul")).toBe("asia");
  expect(suggestedServer("en")).toBe("asia");
});
