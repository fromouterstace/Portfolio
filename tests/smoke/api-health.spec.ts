import { expect, test } from "@playwright/test";

const apiBaseUrl = "http://127.0.0.1:18089";

test("the root health check returns the healthy contract", async ({
  request,
}) => {
  const response = await request.get(`${apiBaseUrl}/`);

  expect(response.status(), "root health route should return HTTP 200").toBe(
    200,
  );
  expect(await response.json()).toEqual({ status: "ok" });
});

test("the API health check returns the healthy contract", async ({
  request,
}) => {
  const response = await request.get(`${apiBaseUrl}/api/healthz`);

  expect(response.status(), "API health route should return HTTP 200").toBe(
    200,
  );
  expect(await response.json()).toEqual({ status: "ok" });
});
