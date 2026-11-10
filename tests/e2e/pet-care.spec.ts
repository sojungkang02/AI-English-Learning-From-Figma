import { test, expect } from "@playwright/test";
import { fixture } from "./fixtures";

test("sleep, wake, level-gated cleaning, nanny and preservation of collectibles", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator(".loading-state")).toHaveCount(0);
  const s = await (await page.request.get("/api/adventure/session")).json();
  fixture((db) => {
    db.prepare("UPDATE pets SET xp=250 WHERE user_id=?").run(s.id);
    db.prepare("UPDATE users SET balance=200 WHERE id=?").run(s.id);
    db.prepare(
      "INSERT INTO inventory VALUES(?,?,1) ON CONFLICT(user_id,item_id) DO UPDATE SET quantity=1",
    ).run(s.id, "mint-scarf");
    db.prepare("UPDATE companion_home SET last_active=? WHERE user_id=?").run(
      new Date(Date.now() - 4 * 86400000).toISOString(),
      s.id,
    );
  });
  await page.reload();
  await page.getByRole("button", { name: "宠物房间", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "欢迎回来，它一直都在。" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "喂食", exact: true }),
  ).toBeDisabled();
  await page.getByRole("button", { name: "温柔唤醒", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("收藏都还在");
  let current = await (await page.request.get("/api/adventure/session")).json();
  expect(current.pet.level).toBe(1);
  expect(
    current.pet.inventory.find((i: any) => i.item_id === "mint-scarf").quantity,
  ).toBe(2);
  await expect(
    page.getByRole("button", { name: "洗澡", exact: true }),
  ).toBeDisabled();
  fixture((db) =>
    db.prepare("UPDATE pets SET xp=100 WHERE user_id=?").run(s.id),
  );
  await page.reload();
  await page.getByRole("button", { name: "积分商店", exact: true }).click();
  await page
    .locator('[data-item="soap"]')
    .getByRole("button", { name: "兑换 · 15 积分", exact: true })
    .click();
  await expect(page.getByRole("status")).toContainText("兑换成功");
  await page.getByRole("button", { name: "宠物房间", exact: true }).click();
  await page.getByRole("button", { name: "洗澡", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("泡泡洗掉");
  current = await (await page.request.get("/api/adventure/session")).json();
  expect(current.pet.cleanliness).toBe(30);
  await page.getByRole("button", { name: "去请保姆", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("保姆已开始");
  await page.reload();
  await page.getByRole("button", { name: "宠物房间", exact: true }).click();
  await expect(page.locator(".nanny-card")).toContainText("照顾中");
});

test("due recall hides meaning until reveal and reschedules once", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator(".loading-state")).toHaveCount(0);
  const s = await (await page.request.get("/api/adventure/session")).json();
  fixture((db) =>
    db
      .prepare(
        "INSERT INTO recall_cards(user_id,knowledge_id,comic_id,exam,knowledge,due) VALUES(?,?,?,?,?,?)",
      )
      .run(
        s.id,
        "word-adapt",
        "test-fixture",
        "TOEFL",
        JSON.stringify({
          id: "word-adapt",
          word: "adapt",
          meaning: "适应；使适合",
          ipa: "/əˈdæpt/",
          example: "Animals adapt to changes in their habitat.",
          context: "",
          collocations: ["adapt to a new situation"],
        }),
        new Date(Date.now() - 10000).toISOString(),
      ),
  );
  await page.getByRole("button", { name: "单词复习", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "adapt", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "适应；使适合", exact: true }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "查看答案", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "适应；使适合", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "想起来了 3 天后" }).click();
  await expect(
    page.getByRole("heading", { name: "今天的复习完成了。" }),
  ).toBeVisible();
  const r = await (await page.request.get("/api/recall")).json();
  expect(r.due).toHaveLength(0);
  expect(r.upcoming[0].interval_days).toBe(3);
});
