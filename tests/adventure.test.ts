import { describe, it, expect } from "vitest";
import { ensureUser, run, row, now } from "../lib/db";
import { generateComic } from "../lib/generation";
import {
  createAdventure,
  companionHint,
  adventureSession,
  companion,
  adopt,
  careFor,
  purchase,
  wear,
  openBox,
  beginLesson,
  answerLesson,
  recalls,
  rateRecall,
  progress,
} from "../lib/adventure";
function user(points = 0) {
  const id = crypto.randomUUID();
  ensureUser(id);
  adventureSession(id);
  run("UPDATE users SET balance=? WHERE id=?", points, id);
  return id;
}
async function lessonFixture(id: string) {
  const c = await generateComic({
    difficulty: "A1",
    genre: "日常",
    style: "像素",
    idea: "environment adapt habitat",
  });
  run(
    "INSERT INTO comics VALUES(?,?,?,?,?,0,?)",
    c.id,
    id,
    JSON.stringify({ exam: "TOEFL" }),
    JSON.stringify(c),
    "test-" + c.id,
    now(),
  );
  return c;
}

describe("three-step learning", () => {
  it("registers a word only after independent spelling, rejects replay, and keeps honest progress", async () => {
    const u = user(),
      c = await lessonFixture(u),
      word = c.knowledge[0];
    let q: any = beginLesson(u, c.id);
    expect(q.stage).toBe("cloze");
    expect(recalls(u).upcoming).toHaveLength(0);
    expect(companion(u).balance).toBe(0);
    q = answerLesson(u, q.id, word.word, q.revision);
    expect(q.stage).toBe("spell");
    expect(q.options).toBeUndefined();
    expect(q.word).toBeUndefined();
    expect(q.knowledge).toBeUndefined();
    expect(q.prompt.toLowerCase()).not.toContain(word.word.toLowerCase());
    expect(recalls(u).upcoming).toHaveLength(0);
    q = answerLesson(u, q.id, "wrong", q.revision);
    expect(q.stage).toBe("spell");
    expect(q.last.correct).toBe(false);
    expect(companion(u).balance).toBe(0);
    const revision = q.revision;
    q = answerLesson(u, q.id, " " + word.word.toUpperCase() + " ", revision);
    expect(q.last.correct).toBe(true);
    expect(q.earned).toBe(20);
    expect(q.index).toBe(1);
    expect(companion(u).balance).toBe(20);
    expect(companion(u).xp).toBe(20);
    expect(recalls(u).upcoming).toHaveLength(1);
    expect(() => answerLesson(u, q.id, word.word, revision)).toThrow("已更新");
    expect(beginLesson(u, c.id).index).toBe(1);
    expect(progress(u).todayMinutes).toBe(2);
    const other = user();
    expect(() => answerLesson(other, q.id, word.word, q.revision)).toThrow();
  });
  it("rewards each word only once across stories and applies the daily cap", async () => {
    const u = user(),
      c = await lessonFixture(u);
    let q: any = beginLesson(u, c.id);
    for (const k of c.knowledge) {
      q = answerLesson(u, q.id, k.word, q.revision);
      q = answerLesson(u, q.id, k.word, q.revision);
    }
    expect(q.done).toBe(true);
    expect(q.earned).toBe(c.knowledge.length * 20);
    expect(progress(u).lessons[0].done).toBe(true);
    const c2 = { ...c, id: crypto.randomUUID() };
    run(
      "INSERT INTO comics VALUES(?,?,?,?,?,0,?)",
      c2.id,
      u,
      JSON.stringify({ exam: "TOEFL" }),
      JSON.stringify(c2),
      "test-" + c2.id,
      now(),
    );
    q = beginLesson(u, c2.id);
    q = answerLesson(u, q.id, c.knowledge[0].word, q.revision);
    q = answerLesson(u, q.id, c.knowledge[0].word, q.revision);
    expect(q.last.awarded).toBe(0);
    expect(q.earned).toBe(0);
    expect(recalls(u).upcoming).toHaveLength(c.knowledge.length);
  });
  it("rates due cards once, keeps scheduling server-side and rejects future cards", async () => {
    const u = user(),
      c = await lessonFixture(u);
    let q: any = beginLesson(u, c.id);
    q = answerLesson(u, q.id, c.knowledge[0].word, q.revision);
    answerLesson(u, q.id, c.knowledge[0].word, q.revision);
    const k = c.knowledge[0].id;
    expect(() => rateRecall(u, k, 3, 0)).toThrow("尚未到期");
    run(
      "UPDATE recall_cards SET due=? WHERE user_id=?",
      new Date(Date.now() - 1000).toISOString(),
      u,
    );
    expect(recalls(u).due).toHaveLength(1);
    const rated = rateRecall(u, k, 2, 0);
    expect(rated.due).toHaveLength(0);
    expect(rated.upcoming[0].interval_days).toBe(3);
    expect(() => rateRecall(u, k, 0, 0)).toThrow();
    expect(() => rateRecall(u, k, 8, 1)).toThrow();
  });
});
describe("chapter content and high-level support", () => {
  it("generates the selected chapter and switches the wetland word selection with the exam", async () => {
    const u = user();
    const wetland = await createAdventure(u, {
      storyId: "wetland",
      exam: "TOEFL",
    });
    expect(wetland.comic.title).toContain("生态探险");
    expect(wetland.comic.knowledge.map((k) => k.word)).toEqual(
      expect.arrayContaining(["adapt", "habitat", "biodiversity"]),
    );
    const ielts = await createAdventure(u, {
      storyId: "wetland",
      exam: "IELTS",
    });
    expect(ielts.comic.knowledge.map((k) => k.word)).toEqual(
      expect.arrayContaining(["environment", "resource", "sustainable"]),
    );
    const history = await createAdventure(u, { storyId: "history" });
    const custom = await createAdventure(u, {
      storyId: "wetland",
      idea: "厨房做蛋糕，重点学习 recipe",
    });
    expect(custom.comic.adventureCustom).toBe(true);
    expect(custom.comic.topic).toBe("美食烹饪");
    expect(custom.comic.panels[0].image).toBeTruthy();
    expect(history.comic.title).toContain("古城手记");
    expect(history.comic.knowledge.map((k) => k.word)).toEqual(
      expect.arrayContaining(["artifact", "excavate", "civilization"]),
    );
  });
  it("allows level-five context hints without exposing the target word", async () => {
    const u = user(),
      c = await lessonFixture(u);
    const q = beginLesson(u, c.id);
    expect(() => companionHint(u, q.id)).toThrow("Lv.5");
    run("UPDATE pets SET xp=700 WHERE user_id=?", u);
    const hint = companionHint(u, q.id);
    expect(hint.hint).toContain("________");
    expect(hint.hint.toLowerCase()).not.toContain(
      c.knowledge[0].word.toLowerCase(),
    );
    expect(() => companionHint(user(), q.id)).toThrow();
  });
  it("caps newly earned points at 200 without blocking genuine mastery", async () => {
    const u = user();
    run(
      "INSERT INTO ledger VALUES(?,?,?,?,?,?)",
      crypto.randomUUID(),
      u,
      "earlier-learning",
      "",
      195,
      now(),
    );
    run("UPDATE users SET balance=195 WHERE id=?", u);
    const c = await lessonFixture(u);
    let q: any = beginLesson(u, c.id);
    q = answerLesson(u, q.id, c.knowledge[0].word, q.revision);
    q = answerLesson(u, q.id, c.knowledge[0].word, q.revision);
    expect(q.last.awarded).toBe(5);
    expect(companion(u).balance).toBe(200);
    expect(recalls(u).upcoming).toHaveLength(1);
  });
});
describe("surprise boxes and supplies", () => {
  it("atomically charges 60 and persists a reward with idempotent retries", () => {
    const u = user(140),
      key = crypto.randomUUID(),
      first = openBox(u, key),
      retry = openBox(u, key);
    expect(first.box.id).toBe(retry.box.id);
    expect(first.box.cost).toBe(60);
    expect(retry.pet.balance).toBe(80);
    expect(
      retry.pet.inventory.find((i) => i.item_id === first.box.item_id)
        ?.quantity,
    ).toBe(1);
    expect(
      row("SELECT COUNT(*) AS n FROM surprise_boxes WHERE user_id=?", u).n,
    ).toBe(1);
    expect(
      row("SELECT COUNT(*) AS n FROM ledger WHERE user_id=? AND amount=-60", u)
        .n,
    ).toBe(1);
  });
  it("leaves balance and inventory unchanged on insufficient funds or invalid request", () => {
    const u = user(59),
      before = companion(u).inventory;
    expect(() => openBox(u, crypto.randomUUID())).toThrow("积分不足");
    expect(() => openBox(u, "invalid")).toThrow("编号");
    expect(companion(u).balance).toBe(59);
    expect(companion(u).inventory).toEqual(before);
    expect(
      row("SELECT COUNT(*) AS n FROM surprise_boxes WHERE user_id=?", u).n,
    ).toBe(0);
  });
  it("enforces item levels, ownership and species and rolls back a failed purchase", () => {
    const u = user(200);
    expect(() => purchase(u, "soap")).toThrow("Lv.2");
    expect(companion(u).balance).toBe(200);
    expect(() => wear(u, "mint-scarf")).toThrow("尚未收藏");
    run("UPDATE pets SET xp=250 WHERE user_id=?", u);
    purchase(u, "mint-scarf");
    expect(companion(u).balance).toBe(140);
    expect(() => purchase(u, "mint-scarf")).toThrow("已经收藏");
    wear(u, "mint-scarf");
    expect(companion(u).equipped).toContain("mint-scarf");
    adopt(u, "rabbit", "雪球");
    expect(() => wear(u, "mint-scarf")).toThrow("另一位");
    expect(companion(u).inventory.some((i) => i.item_id === "mint-scarf")).toBe(
      true,
    );
  });
});
describe("companion care and absence", () => {
  it("keeps care, level gates, consumption and nickname after reopening", () => {
    const u = user(100);
    adopt(u, "capybara", "慢慢");
    const initial = companion(u).hunger;
    careFor(u, "feed");
    expect(companion(u).hunger).toBe(Math.min(100, initial + 20));
    expect(
      companion(u).inventory.find((i) => i.item_id === "food")?.quantity,
    ).toBe(1);
    expect(() => careFor(u, "clean")).toThrow("Lv.2");
    run("UPDATE pets SET xp=100 WHERE user_id=?", u);
    purchase(u, "soap");
    run("UPDATE companion_home SET cleanliness=40 WHERE user_id=?", u);
    careFor(u, "clean");
    expect(companion(u).cleanliness).toBe(70);
    expect(
      companion(u).inventory.find((i) => i.item_id === "soap"),
    ).toBeUndefined();
    expect(adventureSession(u).pet.name).toBe("慢慢");
  });
  it("sleeps after three days and wakes without deleting saved collectibles", () => {
    const u = user(100);
    run("UPDATE pets SET xp=250 WHERE user_id=?", u);
    purchase(u, "mint-scarf");
    run(
      "UPDATE companion_home SET last_active=? WHERE user_id=?",
      new Date(Date.now() - 4 * 86400000).toISOString(),
      u,
    );
    expect(companion(u).sleeping).toBe(true);
    expect(() => careFor(u, "feed")).toThrow("休眠");
    const p = careFor(u, "wake");
    expect(p.level).toBe(1);
    expect(p.sleeping).toBe(false);
    expect(p.hunger).toBe(0);
    expect(p.cleanliness).toBe(0);
    expect(p.inventory.find((i) => i.item_id === "mint-scarf")?.quantity).toBe(
      2,
    );
    expect(() => careFor(u, "wake")).toThrow("不需要");
  });
  it("uses nanny protection to postpone the absence clock", () => {
    const u = user(80);
    purchase(u, "nanny");
    const p = companion(u);
    expect(p.balance).toBe(40);
    expect(p.nannyActive).toBe(true);
    run(
      "UPDATE companion_home SET last_active=? WHERE user_id=?",
      new Date(Date.now() - 5 * 86400000).toISOString(),
      u,
    );
    expect(companion(u).sleeping).toBe(false);
    expect(companion(u).awayDays).toBe(0);
  });
});

import { scheduleAdventure, adventureStatus } from "../lib/adventure-jobs";

it("polls one generated comic per session without exposing quiz answers", async () => {
  const uid = user();
  const queue: (() => Promise<void>)[] = [];
  const start = () => scheduleAdventure(uid, { idea: "海洋保护" }, work => queue.push(work));
  const ticket = start();
  expect(start()).toEqual(ticket);
  expect(queue).toHaveLength(1);
  expect(adventureStatus(uid, ticket.jobId)).toEqual(ticket);
  expect(() => adventureStatus(user(), ticket.jobId)).toThrow();
  await queue[0]();
  const result = adventureStatus(uid, ticket.jobId);
  expect(result.comic?.panels).toHaveLength(6);
  expect(result.comic).not.toHaveProperty("questions");
  expect(adventureStatus(uid, ticket.jobId).comic?.id).toBe(result.comic?.id);
});
