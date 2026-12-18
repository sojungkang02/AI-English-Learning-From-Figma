import { test, expect } from "@playwright/test";
import toefl from "../../lib/toefl.json";
import ielts from "../../lib/ielts.json";
import { comics } from "../../lib/topic-comics";

test("all 16 covers lead to matching readers and embedded exercises", async ({
  page,
}) => {
  test.setTimeout(90000);
  await page.goto("/topics");
  const paths = new Set<string>();
  for (const comic of comics) {
    const { index, title, exam, slug } = comic;
    if (index === 8) {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.getByRole("button", { name: exam, exact: true }).click();
    }
    if (index % 8 && (index % 8) % 3 === 0)
      await page.getByLabel("下一页").click();
    const card = page
      .locator(".shelf a")
      .filter({ has: page.getByRole("heading", { name: title, exact: true }) });
    await card.click();
    await expect(page).toHaveURL(new RegExp("/topics/" + slug + "$"));
    paths.add(page.url());
    const lesson = [...toefl, ...ielts][index];
    await expect(page.locator("h1")).toHaveText(title);
    await expect(page.locator(".comic-sheet img")).toHaveAttribute(
      "src",
      `/artwork/lessons/comic-${index}.jpg`,
    );
    await page
      .locator(".comic-sheet img")
      .evaluate((img) => (img as HTMLImageElement).decode());
    await page.locator(".terms button").first().click();
    await expect(page.locator("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.locator("#practice")).toHaveCount(0);
    await page.getByRole("link", { name: "练习", exact: true }).click();
    await expect(page.locator(".comic-sheet")).toHaveCount(0);
    await expect(page.locator("#practice h2")).toBeInViewport();
    await expect(page.locator("#practice")).toContainText(title);
    for (const q of lesson.questions) {
      await expect(page.locator(".quiz-card h3")).toHaveText(q.prompt);
      await page.locator(".choices button").nth(q.correct).click();
    }
    await page.getByText("填入示例句", { exact: true }).click();
    await expect(page.locator("textarea")).toHaveValue(lesson.example);
    await page.getByText("确认答案 →", { exact: true }).click();
    await expect(page.getByText("四步已完成 · " + lesson.target)).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(page.viewportSize()!.width);
    await page.getByText("← 回到漫画").click();
    await expect(page.locator("#practice")).toHaveCount(0);
    await page.getByRole("link", { name: "← 返回主题学习" }).click();
    await expect(card).toBeVisible();
  }
  expect(paths.size).toBe(16);
});

test("daily attendance persists and can't be duplicated", async ({ page }) => {
  await page.goto("/#checkin");
  await page.getByText("今日打卡 →").click();
  await expect(page.getByText("✓ 今日已打卡")).toBeDisabled();
  await page.request.post("/api/attendance", { data: { action: "stamp" } });
  await page.reload();
  await expect(page.getByText("累计打卡 1 天")).toBeVisible();
});

test("creator opens from the topic shelf and uses the selected word count", async ({
  page,
}) => {
  await page.goto("/topics");
  await page.getByText("生成学习内容").click();
  await page.getByText("3 个单词").click();
  await page.locator(".creator textarea").fill("湿地环境");
  const created = page.waitForResponse((r) =>
    r.url().endsWith("/api/adventure/create"),
  );
  await page.getByText("生成我的漫画").click();
  await page.getByRole("button", { name: /生成好了，开始阅读/ }).click();
  expect((await (await created).json()).comic.knowledge).toHaveLength(3);
  await expect(page.locator(".comic-panel")).toHaveCount(6);
});

test("a short topic bank can supply eight words",async({request})=>{
  await request.get("/api/adventure/session");
  const result=await request.post("/api/adventure/create",{data:{exam:"IELTS",rank:"高级",idea:"湿地",count:8}});
  expect((await result.json()).comic.knowledge).toHaveLength(8);
});
