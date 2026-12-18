import { test, expect } from "@playwright/test";

// One journey through the real app, API and emulators. Every run has its own account, household
// and chore (TEST-4), so repeated runs never collide.
test("a new member signs in, creates a household, adds a chore and checks it off on Today", async ({
  page,
}) => {
  const run = Date.now();
  const email = `e2e-${run}@example.com`;
  const name = `E2E ${run}`;
  const title = `Smoke ${run}`;
  // Vuetify puts the test ID on the field's wrapper, so the input is found inside it.
  const field = (testId) => page.getByTestId(testId).locator("input");

  // R2: the Google button opens the Auth emulator popup, where the test adds a new account.
  // TODO(TD-e2e-smoke-1): the SDK and the emulator popup load scripts from the Internet.
  await page.goto("/");
  await expect(page).toHaveURL(/\/sign-in(\?|$)/);
  const popupPromise = page.waitForEvent("popup");
  await page.getByTestId("google-sign-in").click();
  const popup = await popupPromise;
  // The widget's click handlers come from an inline script after a blocking unpkg script, so its
  // button shows before it works: wait until the widget page has run its scripts.
  await popup.waitForURL(/\/emulator\/auth\/handler/, {
    waitUntil: "domcontentloaded",
  });
  await popup.locator("#add-account-button").click();
  await popup.locator("#email-input").fill(email);
  await popup.locator("#display-name-input").fill(name);
  await popup.locator("#sign-in").click();
  await expect(page).toHaveURL(/\/onboarding$/);

  // R3: the "Garsonieră" template gives a household with its 4 rooms.
  await page.getByTestId("template-studio").click();
  await page.getByTestId("create-household").click();
  await expect(page).toHaveURL(/\/rooms$/);
  const roomCards = page.locator('a[href^="/rooms/"]');
  await expect(roomCards).toHaveCount(4);
  // The real listeners pass the emulator's rules: Rooms follows other sessions' changes.
  await expect(page.getByTestId("live-chip")).toHaveText("Actualizat live");

  // R4: a daily, most important, 1-minute chore, due today (the empty due day), so Today plans it
  // in the visible list within the default 30-minute budget.
  await roomCards.first().click();
  await page.getByTestId("add-chore").click();
  // The title's autofocus fires 50 ms after the dialog shows; filling the next field before that
  // would send its text to the title.
  await expect(field("chore-title")).toBeFocused();
  await field("chore-title").fill(title);
  await field("chore-minutes").fill("1");
  await field("chore-days").fill("1");
  await expect(field("chore-title")).toHaveValue(title);
  await expect(field("chore-minutes")).toHaveValue("1");
  await page.getByTestId("chore-more").click();
  await page.getByTestId("chore-importance-3").click();
  await page.getByTestId("chore-save").click();
  await expect(page.getByTestId("chore-title")).toBeHidden();
  await page.goto("/chores");
  await expect(page.getByText(title)).toBeVisible();

  // R5: Today has no "done" row: a checked-off chore leaves the plan, with a "gata" notice.
  await page.goto("/");
  const done = page.getByRole("button", {
    name: `Gata: ${title}`,
    exact: true,
  });
  await done.click();
  await expect(page.getByTestId("undo-snackbar")).toContainText(
    `${title}: gata`,
  );
  await expect(done).toHaveCount(0);
  await page.reload();
  await expect(page.getByTestId("room-open").first()).toBeVisible(); // the plan has loaded
  await expect(done).toHaveCount(0);
});
