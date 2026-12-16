import { test, expect, type Locator } from "@playwright/test";
import { fixture } from "./fixtures";

async function decode(images: Locator) {
  for (const image of await images.all()) {
    await image.scrollIntoViewIfNeeded();
    expect(
      await image.evaluate(async (node) => {
        const image = node as HTMLImageElement;
        await image.decode();
        return image.naturalWidth > 0;
      }),
    ).toBe(true);
  }
}

test("original Figma artwork is used in home, topic cards, style examples, pets, room and shop", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator(".loading-state")).toHaveCount(0);
  await expect(page.locator(".hero-visual img")).toHaveAttribute(
    "src",
    "/artwork/home/forest.png",
  );
  await decode(page.locator(".hero-visual img"));
  await page.getByRole("button", { name: "主题学习", exact: true }).click();
  expect(
    await page
      .locator(".story-card>img")
      .evaluateAll((images) => images.map((i) => i.getAttribute("src"))),
  ).toEqual([
    "/artwork/lessons/0.jpg",
    "/artwork/lessons/1.jpg",
    "/artwork/lessons/2.jpg",
    "/artwork/covers/wetland.png",
    "/artwork/covers/space.png",
    "/artwork/covers/history.png",
  ]);
  await decode(page.locator(".story-card>img"));
  await expect(page.locator(".comic-example-grid img")).toHaveCount(4);
  await decode(page.locator(".comic-example-grid img"));
  await expect(page.locator(".comic-style-examples")).toContainText(
    "不是本次生成结果",
  );
  await page.getByRole("button", { name: "我的伙伴", exact: true }).click();
  expect(
    await page
      .locator(".friend-portrait img")
      .evaluateAll((images) => images.map((i) => i.getAttribute("src"))),
  ).toEqual(
    ["cat", "rabbit", "dog", "capybara", "sheep"].map(
      (s) => `/artwork/themes/${s}-1-neutral.png`,
    ),
  );
  await decode(page.locator(".friend-portrait img"));
  await page.getByRole("button", { name: "宠物房间", exact: true }).click();
  await expect(page.locator(".room-art")).toHaveAttribute(
    "src",
    "/artwork/themes/room-1.jpg",
  );
  await decode(page.locator(".room-art"));
  const roomBounds = await page.locator(".room-art").boundingBox();
  const petBounds = await page.locator(".room-pet").boundingBox();
  expect(petBounds!.y + petBounds!.height).toBeLessThanOrEqual(
    roomBounds!.y + roomBounds!.height,
  );
  expect(
    await page
      .locator(".room-scene")
      .evaluate((el) => el.getBoundingClientRect().height),
  ).toBeLessThan(roomBounds!.height + 5);
  await page.getByRole("button", { name: "积分商店", exact: true }).click();
  expect(
    await page
      .locator(".item-art img")
      .evaluateAll((images) => images.map((i) => i.getAttribute("src"))),
  ).toEqual(
    ["carrot", "scarf", "soap", "hat", "ball", "house"].map(
      (s) => `/artwork/items/${s}.png`,
    ),
  );
  await decode(page.locator(".item-art img"));
  await page.getByRole("button", { name: "惊喜盲盒", exact: true }).click();
  await expect(page.locator(".closed-box")).toHaveAttribute(
    "src",
    "/artwork/items/gift.png",
  );
  await decode(page.locator(".closed-box"));
});

test("six capybara expressions use the provided poses and other animals keep their own artwork", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator(".loading-state")).toHaveCount(0);
  await page.getByRole("button", { name: "我的伙伴", exact: true }).click();
  await page.getByRole("button", { name: "就决定是你了" }).click();
  await page
    .getByRole("button", { name: "我的伙伴与收藏", exact: true })
    .click();
  const moods = ["happy", "hungry", "sleepy", "dirty", "sad", "excited"];
  expect(
    await page
      .locator(".emotion-grid .pet-source-image")
      .evaluateAll((images) => images.map((i) => i.getAttribute("src"))),
  ).toEqual(moods.map((m) => `/artwork/themes/capybara-1-${m}.png`));
  await decode(page.locator(".emotion-grid img"));
  await page.getByRole("button", { name: "选择兔子", exact: true }).click();
  await page.getByLabel("伙伴名字").fill("雪球");
  await page.getByRole("button", { name: "就决定是你了" }).click();
  await page
    .getByRole("button", { name: "我的伙伴与收藏", exact: true })
    .click();
  await expect(
    page.locator('.emotion-grid .pixel-pet[data-species="rabbit"]'),
  ).toHaveCount(6);
  await expect(
    page.locator('.emotion-grid .pixel-pet[data-native-emotion="true"]'),
  ).toHaveCount(6);
  expect(await page.locator(".emotion-grid .pet-source-image")
    .evaluateAll(images => images.map(i=>i.getAttribute("src"))))
    .toEqual(moods.map(m=>`/artwork/themes/rabbit-1-${m}.png`));
  await decode(page.locator(".emotion-grid img"));
});

test("level changes choose the six growth sprites in the supplied order and live care selects a mood", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator(".loading-state")).toHaveCount(0);
  const s = await (await page.request.get("/api/adventure/session")).json();
  for (const [index, xp] of [0, 100, 250, 450, 700, 1000].entries()) {
    fixture((db) =>
      db.prepare("UPDATE pets SET xp=? WHERE user_id=?").run(xp, s.id),
    );
    await page.goto("/");
    await expect(page.locator(".loading-state")).toHaveCount(0);
    await expect(
      page.locator(".home-companion .pet-source-image"),
    ).toHaveAttribute(
      "src",
      `/artwork/themes/capybara-${index + 1}-neutral.png`,
    );
    await page.getByRole("button", {name:"宠物房间", exact:true}).click();
    await expect(page.locator(".room-art")).toHaveAttribute("src", `/artwork/themes/room-${index+1}.jpg`);
    await expect(page.locator(".room-pet")).toHaveAttribute("data-level",String(index+1));
  }
  await page.getByRole("button", { name: "学习进度", exact: true }).click();
  expect(await page.locator(".growth-grid img")
    .evaluateAll(images=>images.map(i=>i.getAttribute("src"))))
    .toEqual(Array.from({length:6},(_,i)=>`/artwork/themes/capybara-${i+1}-neutral.png`));
  fixture((db) =>
    db.prepare("UPDATE pets SET hunger=10 WHERE user_id=?").run(s.id),
  );
  await page.goto("/");
  await expect(
    page.locator(".home-companion .pet-source-image"),
  ).toHaveAttribute("src", "/artwork/themes/capybara-6-hungry.png");
});

test("room gallery displays all 30 forms and 180 expressions",async({page})=>{
  await page.goto("/rooms");
  const seen = new Set<string>();
  for(const animal of await page.locator(".theme-animals button").all()){
    await animal.click();
    for(const level of await page.locator(".growth-grid button").all()){
      await level.click();
      const images=page.locator(".room-pet img,.emotion-grid img");
      await images.evaluateAll(nodes=>Promise.all(nodes.map(n=>(n as HTMLImageElement).decode())));
      for(const path of await images.evaluateAll(nodes=>nodes.map(n=>(n as HTMLImageElement).src))) seen.add(path);
    }
  }
  expect(seen.size).toBe(210);
  await page.setViewportSize({width:390,height:844});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
