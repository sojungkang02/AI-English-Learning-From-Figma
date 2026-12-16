import {test, expect} from "@playwright/test";

test("all 16 covers open their own three-panel comic", async ({page})=>{
  await page.goto("/topics");
  const titles = new Set<string>();
  for (const exam of ["TOEFL","IELTS"]) {
    await page.getByRole("button",{name:exam,exact:true}).click();
    for (let i=0;i<3;i++) {
      const cards=page.locator(".shelf button");
      await expect(cards).toHaveCount(i===2?2:3);
      for(const card of await cards.all()){
        const title=await card.locator("h2").innerText();
        titles.add(title);
        await card.click();
        await expect(page.getByRole("dialog").locator("h2")).toHaveText(title);
        await expect(page.locator("dialog figure")).toHaveCount(3);
        await page.getByText("返回主题",{exact:false}).click();
      }
      if(i<2) await page.getByLabel("下一页").click();
    }
  }
  expect(titles.size).toBe(16);
  await page.setViewportSize({width:390,height:844});
  await page.getByRole("button",{name:"人文历史",exact:true}).click();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
