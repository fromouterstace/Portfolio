import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.route(/^https?:\/\/(?!127\.0\.0\.1:4178).*/, (route) =>
    route.abort(),
  );
  await page.goto("/");
});

test("top metrics link to their supporting sections", async ({ page }) => {
  const metricLinks = page.locator(".stats .stat a");
  await expect(metricLinks).toHaveCount(6);

  const targets = await metricLinks.evaluateAll((links) =>
    links.map((link) => ({
      label: link.textContent?.trim(),
      target: link.getAttribute("href"),
    })),
  );
  expect(targets).toEqual([
    { label: "$5M+", target: "#data" },
    { label: "$75M+", target: "#data" },
    { label: "2x", target: "#data" },
    { label: "143%", target: "#data" },
    { label: "39%", target: "#data" },
    { label: "$168K", target: "#performance" },
  ]);

  await metricLinks.first().click();
  await expect(page).toHaveURL(/#data$/);
  await expect(
    page.getByRole("heading", { name: "Check my math" }),
  ).toBeVisible();
});

test("$168K opens the performance and impact section", async ({ page }) => {
  await page
    .getByRole("link", { name: "$168K, performance and impact" })
    .click();

  await expect(page).toHaveURL(/#performance$/);
  await expect(
    page.locator("#performance").getByRole("heading", {
      name: "Performance and Impact",
    }),
  ).toBeVisible();
});

test("visitors can expand the Etch case study", async ({ page }) => {
  const etchStudy = page.locator("#cases details.case-etch");
  await etchStudy.locator("summary").click();

  await expect(
    etchStudy.getByRole("heading", {
      name: "One Inventory Item. One etchID.",
    }),
  ).toBeVisible();
});

test("mobile navigation opens a case study section and closes", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const menu = page.getByRole("button", { name: "Toggle navigation" });

  await menu.click();
  await expect(menu).toHaveAttribute("aria-expanded", "true");
  await page.getByTestId("link-Case Studies").click();

  await expect(page).toHaveURL(/#cases$/);
  await expect(menu).toHaveAttribute("aria-expanded", "false");
});
