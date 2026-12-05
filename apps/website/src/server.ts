import handler, { createServerEntry } from "@tanstack/react-start/server-entry";
import { withPreviewHeaders } from "./features/preview/response";
import { handleMonitoring } from "./features/monitoring/tunnel";
import { monitoringPath } from "./features/monitoring/path";

export default createServerEntry({
  async fetch(request, options) {
    const response =
      new URL(request.url).pathname === monitoringPath
        ? await handleMonitoring(request, __WEBSITE_MONITORING__)
        : await handler.fetch(request, options);
    return withPreviewHeaders(request, response);
  },
});
