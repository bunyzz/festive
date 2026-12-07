import { OTLPLogExporter } from "@opentelemetry/exporter-logs-otlp-http"
import { SeverityNumber, type AnyValueMap, type Logger } from "@opentelemetry/api-logs"
import { resourceFromAttributes } from "@opentelemetry/resources"
import { BatchLogRecordProcessor, LoggerProvider } from "@opentelemetry/sdk-logs"

// A dedicated logger for PostHog Logs. Only lines emitted through
// `logToPostHog` are exported; the app's existing loggers (console etc.)
// are deliberately not attached to this exporter.

let provider: LoggerProvider | null = null
let logger: Logger | null = null
let warned = false

function getLogger(): Logger | null {
  if (logger) return logger

  const token = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN?.trim()
  const host = process.env.NEXT_PUBLIC_POSTHOG_HOST?.trim()
  if (!token || !host) {
    if (process.env.NODE_ENV !== "production" && !warned) {
      warned = true
      const missing = !token
        ? "NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN"
        : "NEXT_PUBLIC_POSTHOG_HOST"
      console.warn(
        `${missing} variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once ${missing} is configured`
      )
    }
    return null
  }

  provider = new LoggerProvider({
    resource: resourceFromAttributes({ "service.name": "treegreeting" }),
    processors: [
      new BatchLogRecordProcessor({
        exporter: new OTLPLogExporter({
          url: `${host.replace(/\/+$/, "")}/i/v1/logs`,
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          timeoutMillis: 2000,
        }),
      }),
    ],
  })
  // Take the logger from our own provider, not the global `logs` API.
  logger = provider.getLogger("treegreeting")
  return logger
}

export function logToPostHog(
  severity: "info" | "warn" | "error",
  body: string,
  attributes: AnyValueMap = {}
): void {
  try {
    getLogger()?.emit({
      body,
      severityNumber:
        severity === "error"
          ? SeverityNumber.ERROR
          : severity === "warn"
            ? SeverityNumber.WARN
            : SeverityNumber.INFO,
      severityText: severity.toUpperCase(),
      attributes,
    })
  } catch {
    // Logging must never affect the app's own work.
  }
}

// Bounded, error-safe flush. Call from `after()` in short-lived route handlers.
export async function flushPostHogLogs(): Promise<void> {
  try {
    await provider?.forceFlush()
  } catch {
    // ignore
  }
}
