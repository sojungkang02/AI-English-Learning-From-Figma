import {test, expect} from "@playwright/test";
import {comics} from "../../lib/topic-comics";

test("all 16 covers lead to matching readers and embedded exercises", async ({page})=>{
  test.setTimeout(90000);
  await page.goto("/topics");
  const paths = new Set<string>();
  for(const comic of comics){
    const {index,title,exam,words,lines,slug}=comic;
    if(index===8){
      await page.setViewportSize({width:390,height:844});
      await page.getByRole("button",{name:exam,exact:true}).click();
    }
    if(index%8 && (index%8)%3===0) await page.getByLabel("下一页").click();
    const card=page.locator(".shelf a").filter({has:page.getByRole("heading",{name:title,exact:true})});
    await card.click();
    await expect(page).toHaveURL(new RegExp("/topics/"+slug+"$"));
    paths.add(page.url());
    await expect(page.locator("h1")).toHaveText("漫画阅读 · "+title);
    await expect(page.locator("figcaption")).toHaveText(lines);
    await page.getByRole("link",{name:"练习",exact:true}).click();
    await expect(page.locator("#practice h2")).toHaveText("练习 · "+title);
    await expect(page.locator("#practice h2")).toBeInViewport();
    for(const [i,word] of words.entries()){
      const question=page.locator("fieldset").nth(i);
      await question.getByRole("button",{name:word,exact:true}).click();
      await expect(question.getByRole("status")).toContainText("正确");
    }
    await expect(page.getByText(/练习完成/)).toBeVisible();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
    await page.getByRole("link",{name:"主题学习"}).click();
    await expect(card).toBeVisible();
  }
  expect(paths.size).toBe(16);
});
