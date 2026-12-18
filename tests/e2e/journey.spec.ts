import { test, expect } from "@playwright/test";
import { fixture } from "./fixtures";

test("comic → cloze → independent spelling → saved SRS, rewards and room", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "嗨，今天想探索什么？" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "选择我的伙伴", exact: true }).click();
  await page.getByLabel("伙伴名字").fill("慢慢");
  await page.getByRole("button", { name: "就决定是你了" }).click();
  await expect(
    page.getByRole("heading", { name: "慢慢的小房间" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "主题学习", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "今天，去哪里冒险？" }),
  ).toBeVisible();
  await page.getByText("生成学习内容").click();
  await page.locator(".creator textarea").fill("湿地");
  const response = page.waitForResponse((r) =>
    r.url().endsWith("/api/adventure/create"),
  );
  await page.getByText("生成我的漫画").click();
  await page.getByRole("button", { name: /生成好了，开始阅读/ }).click();
  const comic = (await (await response).json()).comic;
  await expect(page.locator(".comic-panel")).toHaveCount(6);
  await expect(
    page.getByRole("heading", { name: "① 读一段漫画，发现一个新词。" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "读懂了，去填空" }).click();
  expect(
    (await (await page.request.get("/api/recall")).json()).upcoming,
  ).toHaveLength(0);
  for (let i = 0; i < comic.knowledge.length; i++) {
    const k = comic.knowledge[i];
    await expect(
      page.getByRole("heading", { name: "② 这句话，少了哪个词？" }),
    ).toBeVisible();
    await page
      .locator(".answer-option")
      .filter({ hasText: new RegExp("^\\s*[ABC]\\s*" + k.word + "\\s*$") })
      .click();
    await page.getByRole("button", { name: "确认，去主动拼写" }).click();
    await expect(
      page.getByRole("heading", { name: "③ 不看选项，也能想起来。" }),
    ).toBeVisible();
    await expect(page.locator(".answer-option")).toHaveCount(0);
    expect(
      (await (await page.request.get("/api/recall")).json()).upcoming,
    ).toHaveLength(i);
    if (i === 0) {
      await page.getByLabel("独立拼写").fill("incorrect");
      await page.getByRole("button", { name: "确认我的拼写" }).click();
      await expect(
        page.getByRole("status").filter({ hasText: "再想一想" }),
      ).toBeVisible();
      expect(
        (await (await page.request.get("/api/adventure/session")).json())
          .balance,
      ).toBe(0);
    }
    await page.getByLabel("独立拼写").fill(k.word);
    await page.getByRole("button", { name: "确认我的拼写" }).click();
  }
  await expect(
    page.getByRole("heading", { name: "单词已加入 SRS 间隔复习" }),
  ).toBeVisible();
  await expect(page.locator(".reward-summary")).toContainText(
    "+" + comic.knowledge.length * 20 + " POINTS!",
  );
  const saved = await (await page.request.get("/api/adventure/session")).json();
  expect(saved.progress.mastered).toBe(comic.knowledge.length);
  expect(saved.balance).toBe(comic.knowledge.length * 20);
  expect(saved.pet.xp).toBe(comic.knowledge.length * 20);
  await page.getByRole("button", { name: "去看看慢慢", exact: true }).click();
  const before = (
    await (await page.request.get("/api/adventure/session")).json()
  ).pet.hunger;
  await page.getByRole("button", { name: "喂食", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("吃饱");
  expect(
    (await (await page.request.get("/api/adventure/session")).json()).pet
      .hunger,
  ).toBe(Math.min(100, before + 20));
  await page.reload();
  await page.getByRole("button", { name: "学习进度", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "你的每一点努力，都在发芽。" }),
  ).toBeVisible();
  await expect(page.locator(".study-history")).toContainText("已完成");
});

test("API rejects foreign lessons, replay and forged box amounts", async ({
  request,
  browser,
}) => {
  const s = await (await request.get("/api/adventure/session")).json();
  fixture((db) =>
    db.prepare("UPDATE users SET balance=140 WHERE id=?").run(s.id),
  );
  const id = crypto.randomUUID();
  const first = await request.post("/api/surprises/open", {
    data: { requestId: id, cost: 0, reward: "legendary", points: 9999 },
  });
  expect(first.ok()).toBe(true);
  const b = await first.json();
  expect(b.pet.balance).toBe(80);
  expect(b.box.cost).toBe(60);
  const retry = await (
    await request.post("/api/surprises/open", { data: { requestId: id } })
  ).json();
  expect(retry.box.id).toBe(b.box.id);
  expect(retry.pet.balance).toBe(80);
  const c = await (
    await request.post("/api/adventure/create", {
      data: { storyId: "wetland" },
    })
  ).json();
  const q = await (
    await request.post("/api/adventure/start", {
      data: { comicId: c.comic.id },
    })
  ).json();
  const other = await browser.newContext();
  const foreign = await other.request.post("/api/adventure/answer", {
    data: {
      lessonId: q.id,
      revision: q.revision,
      answer: c.comic.knowledge[0].word,
    },
  });
  expect(foreign.status()).toBe(400);
  await other.close();
  const answer = {
    lessonId: q.id,
    revision: q.revision,
    answer: c.comic.knowledge[0].word,
  };
  const results = await Promise.all([
    request.post("/api/adventure/answer", { data: answer }),
    request.post("/api/adventure/answer", { data: answer }),
  ]);
  expect(results.map((r) => r.status()).sort()).toEqual([200, 400]);
});

test("mobile navigation and every screen fit a 390px viewport", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.locator(".loading-state")).toHaveCount(0);
  for (const label of [
    "主题学习",
    "单词复习",
    "宠物房间",
    "惊喜盲盒",
    "积分商店",
    "学习进度",
    "我的伙伴",
    "今日探索",
  ]) {
    await page.getByRole("button", { name: "打开导航", exact: true }).click();
    await page.getByRole("button", { name: label, exact: true }).click();
    await expect(page.locator(".sidebar")).not.toHaveClass(/is-open/);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
});

test("custom ideas keep the existing themed generation and individual panel images", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator(".loading-state")).toHaveCount(0);
  await page.getByRole("button", { name: "主题学习", exact: true }).click();
  await page.getByText("生成学习内容").click();
  await page.locator(".creator textarea").fill("厨房里做蛋糕，重点学习 recipe");
  const created = page.waitForResponse((r) =>
    r.url().endsWith("/api/adventure/create"),
  );
  await page.getByText("生成我的漫画").click();
  await page.getByRole("button", { name: /生成好了，开始阅读/ }).click();
  const response = await (await created).json();
  expect(response.comic.adventureCustom).toBe(true);
  expect(response.comic.topic).toBe("美食烹饪");
  await expect(page.locator(".comic-panel .comic-artwork > img")).toHaveCount(
    6,
  );
  const decoded = await page
    .locator(".comic-panel .comic-artwork > img")
    .evaluateAll(async (images) =>
      Promise.all(
        images.map(async (image) => {
          await (image as HTMLImageElement).decode();
          return (image as HTMLImageElement).naturalWidth > 0;
        }),
      ),
    );
  expect(decoded.every(Boolean)).toBe(true);
  await expect(
    page.locator('.generated-comic-pet[data-species="capybara"]'),
  ).toHaveCount(6);
});
