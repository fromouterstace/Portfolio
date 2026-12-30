import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import type { NextFunction, Request, Response } from "express";
import test from "node:test";
import {
  addClickjackingHeaders,
  createApiErrorHandler,
  createApiRequestMonitor,
} from "./security-monitor.js";

function mockRequest({
  originalUrl = "/api/search",
  body = {},
}: {
  originalUrl?: string;
  body?: unknown;
} = {}) {
  const warnings: unknown[] = [];
  const errors: unknown[] = [];
  const request = {
    method: "GET",
    path: originalUrl.split("?")[0],
    originalUrl,
    body,
    id: "request_123",
    log: {
      warn: (...args: unknown[]) => warnings.push(args),
      error: (...args: unknown[]) => errors.push(args),
    },
  } as unknown as Request;
  return { request, warnings, errors };
}

function mockResponse() {
  const response = Object.assign(new EventEmitter(), {
    statusCode: 200,
    body: undefined as unknown,
    headers: {} as Record<string, string>,
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(body: unknown) {
      this.body = body;
      return this;
    },
    setHeader(name: string, value: string) {
      this.headers[name] = value;
    },
  });
  return response as unknown as Response & typeof response;
}

test("adds clickjacking and content-type protections", () => {
  const response = mockResponse();
  let continued = false;
  addClickjackingHeaders({} as Request, response, (() => {
    continued = true;
  }) as NextFunction);
  assert.equal(response.headers["X-Frame-Options"], "DENY");
  assert.equal(
    response.headers["Content-Security-Policy"],
    "frame-ancestors 'none'",
  );
  assert.equal(response.headers["X-Content-Type-Options"], "nosniff");
  assert.equal(continued, true);
});

test("sends SQLi and 5xx alerts without forwarding query or body values", () => {
  const alerts: Array<{ channel: string; alert: Record<string, unknown> }> = [];
  const monitor = createApiRequestMonitor((channel, alert) => {
    alerts.push({ channel, alert });
  });
  const { request, warnings } = mockRequest({
    originalUrl: "/api/search?q=%27+UNION+SELECT+password",
    body: { note: "private request value" },
  });
  const response = mockResponse();
  let continued = false;

  monitor(request, response, (() => {
    continued = true;
  }) as NextFunction);
  assert.equal(continued, true);
  assert.equal(warnings.length, 1);
  response.statusCode = 503;
  response.emit("finish");

  assert.deepEqual(
    alerts.map(({ channel, alert }) => [channel, alert.type, alert.statusCode]),
    [
      ["security", "suspicious_request", undefined],
      ["security", "api_5xx", 503],
      ["logs", "api_5xx", 503],
    ],
  );
  const serialized = JSON.stringify(alerts);
  assert.doesNotMatch(serialized, /password|private request value/);
  assert.match(serialized, /SQLI_UNION_SELECT/);
  assert.equal(alerts[0].alert.severity, "HIGH");
  assert.equal(alerts[1].alert.severity, "ERROR");
  assert.equal(alerts[1].alert.environment, process.env.NODE_ENV ?? "unknown");
  assert.match(String(alerts[1].alert.occurredAt), /^\d{4}-\d\d-\d\dT/);
  assert.equal(typeof alerts[1].alert.durationMs, "number");
});

test("reports unhandled errors with a generic response and no error details", () => {
  const alerts: Array<{ channel: string; alert: Record<string, unknown> }> = [];
  const handler = createApiErrorHandler((channel, alert) => {
    alerts.push({ channel, alert });
  });
  const { request, errors } = mockRequest();
  const response = mockResponse();

  handler(
    new Error("database credentials must not appear"),
    request,
    response,
    (() => assert.fail("should send a response")) as NextFunction,
  );

  assert.equal(response.statusCode, 500);
  assert.deepEqual(response.body, { error: "Internal server error" });
  assert.equal(errors.length, 1);
  assert.doesNotMatch(JSON.stringify(errors), /database credentials/);
  assert.deepEqual(
    alerts.map(({ channel, alert }) => [channel, alert.type, alert.statusCode]),
    [
      ["security", "api_5xx", 500],
      ["logs", "api_5xx", 500],
    ],
  );
  assert.ok(alerts.every(({ alert }) => alert.severity === "ERROR"));
  assert.ok(alerts.every(({ alert }) => typeof alert.occurredAt === "string"));
});

test("keeps client request errors out of the 5xx alert channels", () => {
  const alerts: unknown[] = [];
  const handler = createApiErrorHandler((_channel, alert) => {
    alerts.push(alert);
  });
  const { request, warnings } = mockRequest();
  const response = mockResponse();

  handler(
    Object.assign(new Error("invalid JSON"), { status: 400 }),
    request,
    response,
    (() => assert.fail("should send a response")) as NextFunction,
  );

  assert.equal(response.statusCode, 400);
  assert.deepEqual(response.body, { error: "Invalid request" });
  assert.equal(warnings.length, 1);
  assert.equal(alerts.length, 0);
});
