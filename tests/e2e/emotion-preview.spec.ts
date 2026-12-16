import { test, expect, type Page } from "@playwright/test";

async function companions(page: Page, species: string) {
  await page.request.get("/api/adventure/session");
  await page.request.post("/api/companion/adopt", {
    data: { species, name: "小伙伴" },
  });
  await page.goto("/");
  await expect(page.locator(".loading-state")).toHaveCount(0);
  await page.getByRole("button", { name: "我的伙伴", exact: true }).click();
}

test("previews all six original capybara poses, automatically stops, and supports individual replay without changing pet data", async ({
  page,
}) => {
  await companions(page, "capybara");
  const panel = page.locator(".emotions");
  const before = await (
    await page.request.get("/api/adventure/session")
  ).json();
  const sources = await panel
    .locator(".pet-source-image")
    .evaluateAll((images) => images.map((i) => i.getAttribute("src")));
  expect(
    await panel
      .locator(".pet-source-image")
      .evaluateAll((images) =>
        images.every((i) => getComputedStyle(i).animationName === "none"),
      ),
  ).toBe(true);
  await panel.getByRole("button", { name: "播放全部情绪预览" }).click();
  await expect(panel.locator('.emotion-card[aria-pressed="true"]')).toHaveCount(
    6,
  );
  expect(
    await panel
      .locator(".pet-source-image")
      .evaluateAll((images) =>
        images.map((i) => getComputedStyle(i).animationName),
      ),
  ).toEqual(
    ["happy", "hungry", "sleepy", "dirty", "sad", "excited"].map(
      (m) => "emotion-preview-" + m,
    ),
  );
  expect(
    await panel
      .locator(".pet-source-image")
      .evaluateAll((images) => images.map((i) => i.getAttribute("src"))),
  ).toEqual(sources);
  await expect(panel.locator('.emotion-card[aria-pressed="true"]')).toHaveCount(
    0,
    { timeout: 6000 },
  );
  await expect(
    panel.getByRole("button", { name: "播放全部情绪预览" }),
  ).toBeVisible();
  const happy = panel.getByRole("button", {
    name: "开心情绪预览",
    exact: true,
  });
  await happy.focus();
  await page.keyboard.press("Enter");
  await expect(panel.locator('.emotion-card[aria-pressed="true"]')).toHaveCount(
    1,
  );
  await expect(happy).toHaveAttribute("aria-pressed", "true");
  const run = Number(
    await panel.locator(".emotion-grid").getAttribute("data-preview-run"),
  );
  await page.keyboard.press("Space");
  await expect
    .poll(async () =>
      Number(
        await panel.locator(".emotion-grid").getAttribute("data-preview-run"),
      ),
    )
    .toBeGreaterThan(run);
  await panel.getByRole("button", { name: "暂停情绪预览" }).click();
  await expect(panel.locator('.emotion-card[aria-pressed="true"]')).toHaveCount(
    0,
  );
  expect(
    await happy
      .locator("img")
      .evaluate((i) => getComputedStyle(i).animationName),
  ).toBe("none");
  const after = await (await page.request.get("/api/adventure/session")).json();
  expect(after.balance).toBe(before.balance);
  for (const field of ["xp", "hunger", "mood", "inventory"])
    expect(after.pet[field]).toEqual(before.pet[field]);
});

test("dog previews animate the dog, fit mobile, and respect reduced motion", async ({
  page,
}) => {
  await companions(page, "dog");
  await page.setViewportSize({ width: 390, height: 844 });
  const panel = page.locator(".emotions");
  await panel.getByRole("button", { name: "播放全部情绪预览" }).click();
  await expect(panel.locator('.emotion-card[aria-pressed="true"]')).toHaveCount(
    6,
  );
  expect(
    await panel
      .locator(".pet-source-image")
      .evaluateAll((images) =>
        images.every(
          (i) =>
            i.getAttribute("src")?.startsWith("/artwork/themes/dog-1-") &&
            getComputedStyle(i).animationName !== "none",
        ),
      ),
  ).toBe(true);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(
    await panel
      .locator(".pet-source-image")
      .evaluateAll((images) =>
        images.every((i) => getComputedStyle(i).animationName === "none"),
      ),
  ).toBe(true);
  await panel
    .getByRole("button", { name: "饿了情绪预览", exact: true })
    .click();
  await expect(panel.locator('.emotion-card[aria-pressed="true"]')).toHaveCount(
    1,
  );
  await expect(
    panel.getByRole("button", { name: "饿了情绪预览", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
});
