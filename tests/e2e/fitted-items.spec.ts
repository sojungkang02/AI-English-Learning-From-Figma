import { test, expect } from "@playwright/test";
import { fixture } from "./fixtures";

test("surprise box charges once, animates, persists reward and exposes collection", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator(".loading-state")).toHaveCount(0);
  const s = await (await page.request.get("/api/adventure/session")).json();
  fixture((db) =>
    db.prepare("UPDATE users SET balance=140 WHERE id=?").run(s.id),
  );
  await page.reload();
  await page.getByRole("button", { name: "惊喜盲盒", exact: true }).click();
  await page
    .getByRole("button", { name: "开启惊喜 · 60 积分", exact: true })
    .click();
  await expect(page.locator(".surprise-stage h2 .badge")).toBeVisible();
  await expect(page.locator(".box-cost")).toContainText("80");
  const history = await (await page.request.get("/api/surprises")).json();
  expect(history.history).toHaveLength(1);
  const item = history.history[0].item_id;
  await page.getByRole("button", { name: "查看我的收藏", exact: true }).click();
  expect(
    (
      await (await page.request.get("/api/adventure/session")).json()
    ).pet.inventory.some((i: any) => i.item_id === item),
  ).toBe(true);
  await page.reload();
  await page.getByRole("button", { name: "惊喜盲盒", exact: true }).click();
  await expect(page.locator(".box-history .history-row")).toHaveCount(1);
  await expect(page.locator(".rarity-list")).toContainText("普通 65%");
  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(
    await page
      .locator(".closed-box")
      .evaluate((el) => getComputedStyle(el).animationName),
  ).toBe("none");
});

test("owned outfits can be worn and removed, switching companions preserves inventory", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator(".loading-state")).toHaveCount(0);
  const s = await (await page.request.get("/api/adventure/session")).json();
  fixture((db) => {
    db.prepare("UPDATE pets SET xp=250 WHERE user_id=?").run(s.id);
    db.prepare(
      "INSERT INTO inventory VALUES(?,?,1) ON CONFLICT(user_id,item_id) DO UPDATE SET quantity=1",
    ).run(s.id, "mint-scarf");
  });
  await page.reload();
  await page.getByRole("button", { name: "我的伙伴", exact: true }).click();
  await page.getByLabel("伙伴名字").fill("慢慢");
  await page.getByRole("button", { name: "就决定是你了" }).click();
  await page
    .getByRole("button", { name: "我的伙伴与收藏", exact: true })
    .click();
  await page.getByRole("button", { name: "穿戴", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "脱下", exact: true }),
  ).toBeVisible();
  expect(
    (await (await page.request.get("/api/adventure/session")).json()).pet
      .equipped,
  ).toContain("mint-scarf");
  await page.getByRole("button", { name: "选择兔子", exact: true }).click();
  await page.getByLabel("伙伴名字").fill("雪球");
  await page.getByRole("button", { name: "就决定是你了" }).click();
  await expect(
    page.getByRole("heading", { name: "雪球的小房间", exact: true }),
  ).toBeVisible();
  await page.reload();
  const saved = await (await page.request.get("/api/adventure/session")).json();
  expect(saved.pet.species).toBe("rabbit");
  expect(saved.pet.name).toBe("雪球");
  expect(
    saved.pet.inventory.find((i: any) => i.item_id === "mint-scarf").quantity,
  ).toBe(1);
});
