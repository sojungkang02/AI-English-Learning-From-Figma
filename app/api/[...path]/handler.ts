import {
  adventureSession, attendance,
  companionHint,
  adopt,
  careFor,
  purchase,
  wear,
  boxHistory,
  openBox,
  createAdventure,
  beginLesson,
  answerLesson,
  recalls,
  rateRecall,
  progress,
} from "@/lib/adventure";
import { adventureStatus, scheduleAdventure } from "@/lib/adventure-jobs";
import { after, NextRequest, NextResponse } from "next/server";
import {
  db,
  row,
  rows,
  run,
  transaction,
  ensureUser,
  grantPoints,
  now,
  pet,
  shop,
} from "@/lib/db";
import { generateComic, requestKey, localModeration } from "@/lib/generation";
import {
  buyPetItem,
  equipPetItem,
  selectPet,
  interactPet,
  recordPetInteraction,
} from "@/lib/pet-service";
import { petSpecies } from "@/lib/pet-catalog";
import { loadComic, startQuiz, answerQuiz } from "@/lib/quiz";
function publicComic(c: any) {
  const { questions, ...safe } = c;
  return safe;
}
export async function handle(req: NextRequest) {
  let user = req.cookies.get("comic_session")?.value;
  if (!user || !/^[a-f\d-]{36}$/.test(user)) user = crypto.randomUUID();
  ensureUser(user);
  const path = req.nextUrl.pathname.replace("/api/", "");
  let b: any = {};
  if (req.method === "POST") {
    if (
      req.headers.get("origin") &&
      new URL(req.headers.get("origin")!).host !== req.headers.get("host")
    )
      return NextResponse.json({ error: "来源无效" }, { status: 403 });
    try {
      b = await req.json();
    } catch {
      return NextResponse.json({ error: "需要 JSON 请求" }, { status: 400 });
    }
  }
  const uid = user;
  try {
    let result: any;
    if (path === "adventure/session" && req.method === "GET")
      result = adventureSession(uid);
    else if(path==="attendance" && req.method==="POST") result=attendance(uid,b.action);
    else if (path === "adventure/create" && req.method === "POST")
      result = b?.background === true && process.env.LLM_PROVIDER === "paratera" &&
        process.env.IMAGE_PROVIDER === "paratera"
        ? scheduleAdventure(uid, b, work => after(work))
        : await createAdventure(uid, b);
    else if (path === "adventure/status" && req.method === "GET")
      result = adventureStatus(uid, req.nextUrl.searchParams.get("id") || "");
    else if (path === "adventure/hint" && req.method === "POST")
      result = companionHint(uid, String(b.lessonId));
    else if (path === "adventure/start" && req.method === "POST")
      result = beginLesson(uid, String(b.comicId));
    else if (path === "adventure/answer" && req.method === "POST") {
      if (
        typeof b.answer !== "string" ||
        b.answer.length > 100 ||
        !Number.isInteger(b.revision)
      )
        throw new Error("答案格式无效");
      result = answerLesson(uid, String(b.lessonId), b.answer, b.revision);
    } else if (path === "companion/adopt" && req.method === "POST")
      result = adopt(uid, String(b.species), String(b.name || ""));
    else if (path === "companion/care" && req.method === "POST")
      result = careFor(uid, String(b.action));
    else if (path === "companion/buy" && req.method === "POST")
      result = purchase(uid, String(b.itemId));
    else if (path === "companion/wear" && req.method === "POST")
      result = wear(uid, String(b.itemId), b.remove === true);
    else if (path === "surprises" && req.method === "GET")
      result = boxHistory(uid);
    else if (path === "surprises/open" && req.method === "POST")
      result = openBox(uid, String(b.requestId));
    else if (path === "recall" && req.method === "GET") result = recalls(uid);
    else if (path === "recall/rate" && req.method === "POST")
      result = rateRecall(uid, String(b.knowledgeId), b.rating, b.revision);
    else if (path === "adventure/progress" && req.method === "GET")
      result = progress(uid);
    else if (path === "session") {
      const u = row("SELECT * FROM users WHERE id=?", uid);
      result = {
        id: uid,
        nickname: u.nickname,
        profile: JSON.parse(u.profile),
        balance: u.balance,
        comics: rows(
          "SELECT id,content,created FROM comics WHERE user_id=? ORDER BY created DESC LIMIT 12",
          uid,
        ).map((c) => ({
          id: c.id,
          title: JSON.parse(c.content).title,
          created: c.created,
        })),
        pet: pet(uid),
      };
    } else if (path === "profile" && req.method === "POST") {
      const profile = {
        exam: String(b.exam || "CET4").slice(0, 30),
        target: Math.max(0, Math.min(1000, Number(b.target) || 425)),
        minutes: Math.max(5, Math.min(180, Number(b.minutes) || 10)),
        interests: String(b.interests || "科幻").slice(0, 40),
        minor: true,
        leaderboard: b.leaderboard !== false,
      };
      const nickname = String(b.nickname || "星际学员").slice(0, 16);
      if (!localModeration(nickname).safe)
        throw new Error("请使用不含个人信息的昵称");
      run(
        "UPDATE users SET nickname=?,profile=? WHERE id=?",
        nickname,
        JSON.stringify(profile),
        uid,
      );
      if (petSpecies.some((p) => p.id === b.species))
        run("UPDATE pets SET species=? WHERE user_id=?", b.species, uid);
      result = { ok: true };
    } else if (path === "comics/generate" && req.method === "POST") {
      const currentPet = pet(uid);
      const input = {
        difficulty: String(b.difficulty || "CET4"),
        genre: String(b.genre || "科幻").slice(0, 20),
        style: String(b.style || "水彩").slice(0, 20),
        idea: String(b.idea || "和我的小伙伴一起冒险").slice(0, 1000),
        lowCost: !!b.lowCost,
        cast: {
          pet: {
            species: currentPet.species,
            name: currentPet.name,
            equipped: currentPet.equipped,
            cleanliness: currentPet.care.cleanliness,
          },
          additional: (Array.isArray(b.characters) ? b.characters : [])
            .slice(0, 2)
            .map((c: any) => ({
              name: String(c.name || "")
                .trim()
                .slice(0, 24),
              role: String(c.role || "朋友").slice(0, 80),
              appearance: String(c.appearance || "").slice(0, 120),
            }))
            .filter((c: any) => c.name),
        },
      };
      const recent = row(
        "SELECT COUNT(*) AS n FROM comics WHERE user_id=? AND created>?",
        uid,
        new Date(Date.now() - 60000).toISOString(),
      ).n;
      if (Number(recent) >= 5) throw new Error("生成过于频繁，请稍后再试");
      const key = requestKey(input);
      const cached = row(
        "SELECT content FROM comics WHERE user_id=? AND cache_key=?",
        uid,
        key,
      );
      if (cached && b.reuse === true && !b.regenerate)
        result = {
          comic: publicComic(JSON.parse(cached.content)),
          cached: true,
        };
      else {
        const recentDialogues = rows(
          "SELECT json_extract(content,'$.panels') AS panels FROM comics WHERE user_id=? ORDER BY created DESC LIMIT 6",
          uid,
        ).map((c) =>
          JSON.parse(c.panels)
            .map((p: any) => p.dialogue)
            .join("\n"),
        );
        const comic = await generateComic(input, { recentDialogues });
        transaction(() => {
          run(
            "INSERT INTO comics VALUES(?,?,?,?,?,0,?)",
            comic.id,
            uid,
            JSON.stringify(input),
            JSON.stringify(comic),
            key,
            now(),
          );
          run(
            "INSERT INTO moderation VALUES(?,?,?,?,?)",
            crypto.randomUUID(),
            uid,
            comic.moderated ? "rewritten" : "safe",
            comic.moderated ? 1 : 0,
            now(),
          );
        });
        result = { comic: publicComic(comic), cached: false };
      }
    } else if (/^comics\/[^/]+$/.test(path) && req.method === "GET")
      result = { comic: publicComic(loadComic(uid, path.split("/")[1])) };
    else if (path === "points/claim" && req.method === "POST") {
      result = transaction(() => {
        loadComic(uid, String(b.comicId));
        const c = row(
          "SELECT read_done FROM comics WHERE id=? AND user_id=?",
          b.comicId,
          uid,
        );
        if (c.read_done) return { awarded: 0 };
        run("UPDATE comics SET read_done=1 WHERE id=?", b.comicId);
        recordPetInteraction(uid, "study");
        return {
          awarded: grantPoints(uid, "reading:" + b.comicId, 10),
          balance: row("SELECT balance FROM users WHERE id=?", uid).balance,
        };
      });
    } else if (path === "quiz/start" && req.method === "POST")
      result = startQuiz(uid, String(b.comicId));
    else if (path === "quiz/answer" && req.method === "POST") {
      if (
        typeof b.answer !== "string" ||
        b.answer.length > 1000 ||
        !Number.isInteger(b.revision)
      )
        throw new Error("答案格式无效");
      result = await answerQuiz(uid, String(b.sessionId), b.answer, b.revision);
    } else if (path === "review/due")
      result = {
        due: rows(
          "SELECT * FROM reviews WHERE user_id=? AND completed=0 AND due<=? ORDER BY due",
          uid,
          now(),
        ),
        upcoming: rows(
          "SELECT * FROM reviews WHERE user_id=? AND completed=0 AND due>? ORDER BY due LIMIT 20",
          uid,
          now(),
        ),
        mistakes: rows(
          "SELECT * FROM mastery WHERE user_id=? AND errors>0",
          uid,
        ),
      };
    else if (path === "pet" && req.method === "GET") result = pet(uid);
    else if (path === "pet/interact" && req.method === "POST")
      result = interactPet(uid, String(b.action));
    else if (path === "pet/buy" && req.method === "POST")
      result = buyPetItem(uid, String(b.itemId));
    else if (path === "pet/select" && req.method === "POST")
      result = selectPet(uid, String(b.species));
    else if (path === "pet/feed" && req.method === "POST") {
      result = transaction(() => {
        const food = row(
          "SELECT quantity FROM inventory WHERE user_id=? AND item_id=?",
          uid,
          "food",
        );
        if (!food || food.quantity < 1)
          throw new Error("小鱼干用完了，去商店看看吧");
        run(
          "UPDATE inventory SET quantity=quantity-1 WHERE user_id=? AND item_id=?",
          uid,
          "food",
        );
        run(
          "UPDATE pets SET hunger=MIN(100,hunger+25),mood=MIN(100,mood+5),xp=xp+5 WHERE user_id=?",
          uid,
        );
        recordPetInteraction(uid, "feed");
        return pet(uid);
      });
    } else if (path === "pet/equip" && req.method === "POST")
      result = equipPetItem(uid, String(b.itemId), b.remove === true);
    else if (path === "leaderboard") {
      const profile = JSON.parse(
        row("SELECT profile FROM users WHERE id=?", uid).profile,
      );
      if (!profile.leaderboard) result = { entries: [], disabled: true };
      else {
        const start = new Date();
        start.setUTCDate(start.getUTCDate() - ((start.getUTCDay() + 6) % 7));
        start.setUTCHours(0, 0, 0, 0);
        result = {
          entries: rows(
            "SELECT u.id,u.nickname,COALESCE(SUM(l.amount),0) AS points FROM users u JOIN ledger l ON u.id=l.user_id WHERE l.amount>0 AND l.created>=? AND json_extract(u.profile,'$.leaderboard')=1 GROUP BY u.id ORDER BY points DESC LIMIT 30",
            start.toISOString(),
          ).map((x, i) => ({
            ...x,
            rank: i + 1,
            isMe: x.id === uid,
            id: undefined,
          })),
          scope: "weekly",
        };
      }
    } else if (path.startsWith("report/learner/")) {
      if (path.split("/")[2] !== uid) throw new Error("无权访问其他学员报告");
      result = {
        mastery: rows(
          "SELECT word,highest,errors,mastered FROM mastery WHERE user_id=?",
          uid,
        ),
        lessons: row(
          "SELECT COUNT(*) AS n FROM comics WHERE user_id=? AND read_done=1",
          uid,
        ).n,
        points: row("SELECT balance FROM users WHERE id=?", uid).balance,
        reviews: row(
          "SELECT COUNT(*) AS n FROM reviews WHERE user_id=? AND completed=0",
          uid,
        ).n,
        ledger: rows(
          "SELECT amount,created FROM ledger WHERE user_id=? ORDER BY created DESC LIMIT 20",
          uid,
        ),
      };
    } else if (path === "favorites" && req.method === "POST") {
      run(
        "INSERT OR IGNORE INTO favorites VALUES(?,?)",
        uid,
        String(b.knowledgeId).slice(0, 100),
      );
      result = { ok: true };
    } else if (path === "data/export") {
      result = {
        user: row(
          "SELECT nickname,profile,balance,created FROM users WHERE id=?",
          uid,
        ),
        comics: rows("SELECT content FROM comics WHERE user_id=?", uid),
        mastery: rows("SELECT * FROM mastery WHERE user_id=?", uid),
        reviews: rows("SELECT * FROM reviews WHERE user_id=?", uid),
        ledger: rows("SELECT * FROM ledger WHERE user_id=?", uid),
        pet: pet(uid),
        quizzes: rows("SELECT * FROM quizzes WHERE user_id=?", uid),
        favorites: rows(
          "SELECT knowledge_id FROM favorites WHERE user_id=?",
          uid,
        ),
        moderation: rows(
          "SELECT category,rewritten,created FROM moderation WHERE user_id=?",
          uid,
        ),
      };
    } else if (path === "data/delete" && req.method === "POST") {
      transaction(() => {
        for (const table of [
          "companion_home",
          "adventure_lessons",
          "recall_cards",
          "surprise_boxes",
          "study_activity",
          "pet_care",
          "comics",
          "quizzes",
          "mastery",
          "reviews",
          "ledger",
          "pets",
          "inventory",
          "moderation",
          "favorites",
          "flags",
        ])
          run(`DELETE FROM ${table} WHERE user_id=?`, uid);
        run("DELETE FROM users WHERE id=?", uid);
      });
      result = { ok: true };
    } else return NextResponse.json({ error: "接口不存在" }, { status: 404 });
    const response = NextResponse.json(result);
    response.headers.set("Cache-Control", "no-store");
    response.cookies.set("comic_session", uid, {
      httpOnly: true,
      sameSite: "lax",
      secure: req.nextUrl.protocol === "https:",
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
    });
    return response;
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "请求失败" },
      { status: 400 },
    );
  }
}
