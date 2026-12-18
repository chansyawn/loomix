import { captureException, init, setAttributes } from "@sentry/tanstackstart-react";
import { isNotFound, isRedirect } from "@tanstack/react-router";
import { monitoringPath } from "./path";
import { documentRay, monitoringSessionId } from "./browser-context";
import { resourceFailure, resourceFailureGroup } from "./trace-resource";

if (__WEBSITE_MONITORING__ && location.origin === __WEBSITE_MONITORING__.origin) {
  const { prNumber, resourceRelease } = __WEBSITE_MONITORING__;
  const session = monitoringSessionId();
  init({
    dsn: __WEBSITE_MONITORING__.dsn,
    tunnel: monitoringPath,
    environment: __WEBSITE_MONITORING__.environment,
    release: __WEBSITE_MONITORING__.release,
    tracesSampleRate: __WEBSITE_MONITORING__.environment === "validation" ? 1 : 0.1,
    tracePropagationTargets: [],
    initialScope: {
      ...(session && { user: { id: session } }),
      tags: {
        resource_release: resourceRelease,
        pr_number: prNumber,
      },
    },
    beforeSendSpan(span) {
      const attributes = span.attributes;
      const route = attributes["url.template"];
      const op = attributes["sentry.op"];
      for (const key of Object.keys(attributes)) {
        if (key.startsWith("params.") || key.startsWith("url.path.parameter."))
          delete attributes[key];
      }
      if (
        typeof route === "string" ||
        op === "pageload" ||
        op === "navigation" ||
        op === "resource.load"
      ) {
        delete attributes["url.full"];
        if (typeof route === "string") attributes["url.path"] = route;
        else delete attributes["url.path"];
      }
      return span;
    },
    beforeSend(event, hint) {
      const error = hint.originalException;
      if (
        isNotFound(error) ||
        isRedirect(error) ||
        (error instanceof Error && error.name === "AbortError")
      )
        return null;
      const ray = documentRay();
      const resource = resourceFailure(error);
      const group = resourceFailureGroup(error);
      if (group) {
        event.fingerprint = ["resource-network", group];
        event.tags = { ...event.tags, resource_network: group };
      }
      if (ray || resource) {
        event.contexts = {
          ...event.contexts,
          ...(ray && { cloudflare: { document_ray: ray } }),
          ...(resource && { resource }),
        };
      }
      return event;
    },
  });
  setAttributes({
    resource_release: resourceRelease,
    ...(prNumber === undefined ? {} : { pr_number: prNumber }),
  });
}

export function captureRouteError(error: unknown, info: { componentStack?: string | null }) {
  captureException(error, { contexts: { react: { componentStack: info.componentStack } } });
}
