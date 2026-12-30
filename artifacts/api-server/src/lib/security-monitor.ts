import type { NextFunction, Request, Response } from "express";
import {
  findSqlInjectionIndicator,
  normalizeRoute,
  reportDiscordAlert,
  type AlertChannel,
  type ApiAlert,
} from "./discord-alerts.js";

type RequestWithLogId = Request & { id?: string | number };
type AlertReporter = (
  channel: AlertChannel,
  alert: ApiAlert,
) => void | Promise<void>;

function safeRequestId(value: string | number | undefined): string | undefined {
  if (value === undefined) return undefined;
  return String(value)
    .replace(/[^a-zA-Z0-9_-]/g, "_")
    .slice(0, 48);
}

function requestContext(
  req: RequestWithLogId,
  occurredAt = new Date().toISOString(),
) {
  return {
    method: req.method.toUpperCase(),
    route: normalizeRoute(req.path),
    requestId: safeRequestId(req.id),
    occurredAt,
    environment: process.env.NODE_ENV ?? "unknown",
  };
}

function responseStatusForError(error: unknown): number {
  if (!error || typeof error !== "object" || !("status" in error)) return 500;
  const status = (error as { status?: unknown }).status;
  return typeof status === "number" && status >= 400 && status < 500
    ? status
    : 500;
}

export function addClickjackingHeaders(
  _req: Request,
  res: Response,
  next: NextFunction,
): void {
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Content-Security-Policy", "frame-ancestors 'none'");
  res.setHeader("X-Content-Type-Options", "nosniff");
  next();
}

export function createApiRequestMonitor(
  report: AlertReporter = reportDiscordAlert,
) {
  return function monitorRequest(
    req: Request,
    res: Response,
    next: NextFunction,
  ): void {
    const extendedReq = req as RequestWithLogId;
    const startedAt = Date.now();
    const context = requestContext(
      extendedReq,
      new Date(startedAt).toISOString(),
    );

    const ruleCode = findSqlInjectionIndicator(req.originalUrl, req.body);
    if (ruleCode) {
      req.log.warn(
        { securityRule: ruleCode, ...context },
        "Suspicious request pattern detected",
      );
      void report("security", {
        type: "suspicious_request",
        severity: "HIGH",
        ...context,
        ruleCode,
      });
    }

    res.once("finish", () => {
      if (res.statusCode < 500) return;
      const alert = {
        type: "api_5xx",
        severity: "ERROR",
        ...context,
        statusCode: res.statusCode,
        durationMs: Math.max(0, Date.now() - startedAt),
      };
      void report("security", alert);
      void report("logs", alert);
    });

    next();
  };
}

export function createApiErrorHandler(
  report: AlertReporter = reportDiscordAlert,
) {
  return function handleError(
    error: unknown,
    req: Request,
    res: Response,
    next: NextFunction,
  ): void {
    if (res.headersSent) {
      next(error);
      return;
    }

    const context = requestContext(req as RequestWithLogId);
    const statusCode = responseStatusForError(error);
    if (statusCode < 500) {
      req.log.warn({ ...context, statusCode }, "API request rejected");
      res.status(statusCode).json({ error: "Invalid request" });
      return;
    }

    req.log.error({ ...context }, "Unhandled API request error");
    void report("security", {
      type: "api_5xx",
      severity: "ERROR",
      ...context,
      statusCode,
    });
    void report("logs", {
      type: "api_5xx",
      severity: "ERROR",
      ...context,
      statusCode,
    });
    res.status(statusCode).json({ error: "Internal server error" });
  };
}

export const monitorApiRequest = createApiRequestMonitor();
export const handleApiError = createApiErrorHandler();
