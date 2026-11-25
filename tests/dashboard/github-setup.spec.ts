import { expect, test } from "@/tests/fixtures";

test("coming back from GitHub after adding repos opens the dashboard", async ({
  page,
}) => {
  await page.goto("/signin");
  await page.getByLabel("Site token").fill("e2e-token");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL("/");

  const response = await page.request.get(
    "/github/setup?installation_id=1&setup_action=update",
    { maxRedirects: 0 },
  );
  expect(response.status()).toBe(307);
  expect(new URL(response.headers().location).pathname).toBe("/");
});
