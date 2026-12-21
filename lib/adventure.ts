import { randomInt } from "node:crypto";
import {
  db,
  row,
  rows,
  run,
  transaction,
  ensureUser,
  now,
  grantPoints,
} from "./db";
import { loadComic } from "./quiz";
import { generateComic, localModeration, type Knowledge } from "./generation";

db.exec(`
 CREATE TABLE IF NOT EXISTS companion_home(user_id TEXT PRIMARY KEY,name TEXT NOT NULL,adopted INTEGER DEFAULT 0,energy INTEGER DEFAULT 85,cleanliness INTEGER DEFAULT 100,last_active TEXT NOT NULL,nanny_until TEXT,awakenings INTEGER DEFAULT 0);
 CREATE TABLE IF NOT EXISTS adventure_lessons(id TEXT PRIMARY KEY,user_id TEXT NOT NULL,comic_id TEXT NOT NULL,word_index INTEGER DEFAULT 0,stage TEXT NOT NULL DEFAULT 'cloze',revision INTEGER DEFAULT 0,completed INTEGER DEFAULT 0,last TEXT,created TEXT NOT NULL,earned INTEGER DEFAULT 0);
 CREATE TABLE IF NOT EXISTS recall_cards(user_id TEXT,knowledge_id TEXT,comic_id TEXT,exam TEXT,knowledge TEXT,due TEXT,interval_days REAL DEFAULT 1,revision INTEGER DEFAULT 0,PRIMARY KEY(user_id,knowledge_id));
 CREATE TABLE IF NOT EXISTS surprise_boxes(id TEXT PRIMARY KEY,user_id TEXT,request_id TEXT,item_id TEXT,rarity TEXT,cost INTEGER,created TEXT,UNIQUE(user_id,request_id));
 CREATE TABLE IF NOT EXISTS daily_stamps(user_id TEXT,day TEXT,PRIMARY KEY(user_id,day));
 CREATE TABLE IF NOT EXISTS stamp_rewards(user_id TEXT PRIMARY KEY,title INTEGER DEFAULT 0,shelf INTEGER DEFAULT 0,outfit INTEGER DEFAULT 0);
 CREATE TABLE IF NOT EXISTS study_activity(user_id TEXT,day TEXT,minutes REAL DEFAULT 0,PRIMARY KEY(user_id,day));
`);

if (
  !rows("PRAGMA table_info(adventure_lessons)").some((c) => c.name === "earned")
)
  run("ALTER TABLE adventure_lessons ADD COLUMN earned INTEGER DEFAULT 0");

import { levelThresholds } from "./themes";
export { levelThresholds };
export function companionLevel(xp: number) {
  return levelThresholds.filter((n) => xp >= n).length;
}
export const supplies = [
  {
    id: "carrot",
    name: "新鲜胡萝卜",
    icon: "carrot",
    price: 20,
    kind: "food",
    level: 1,
    description: "脆脆的小点心，饱腹度 +20。",
  },
  {
    id: "mint-scarf",
    name: "薄荷方巾",
    icon: "scarf",
    price: 60,
    kind: "outfit",
    level: 3,
    description: "一小片薄荷色，给日常添一点清新。",
  },
  {
    id: "soap",
    name: "泡泡香皂",
    icon: "soap",
    price: 15,
    kind: "clean",
    level: 2,
    description: "温和洗去小泥点，清洁度 +30。",
  },
  {
    id: "explorer-hat",
    name: "探险小帽",
    icon: "hat",
    price: 80,
    kind: "outfit",
    level: 3,
    description: "带着一片小树叶，准备去看世界。",
  },
  {
    id: "mint-ball",
    name: "薄荷弹力球",
    icon: "ball",
    price: 30,
    kind: "toy",
    level: 4,
    description: "滚一滚，跳一跳，心情 +20。",
  },
  {
    id: "nanny",
    name: "安心保姆 · 3 天",
    icon: "house",
    price: 40,
    kind: "service",
    level: 1,
    description: "照顾饱食与清洁，防止进入休眠。",
  },
  {
    id: "bell",
    name: "铃铛项圈",
    icon: "bell",
    price: 60,
    kind: "outfit",
    level: 3,
    description: "猫咪的叮当小心意。",
  },
  {
    id: "carrot-clip",
    name: "胡萝卜发夹",
    icon: "carrot",
    price: 60,
    kind: "outfit",
    level: 3,
    description: "兔子专属的一点可爱。",
  },
  {
    id: "ribbon",
    name: "探险领结",
    icon: "bow",
    price: 60,
    kind: "outfit",
    level: 3,
    description: "狗狗出发时的小仪式。",
  },
  {
    id: "flower",
    name: "小雏菊头饰",
    icon: "flower",
    price: 60,
    kind: "outfit",
    level: 3,
    description: "送给温柔小羊的一朵花。",
  },
] as const;
const signature: Record<string, string> = {
  cat: "bell",
  rabbit: "carrot-clip",
  dog: "ribbon",
  capybara: "mint-scarf",
  sheep: "flower",
  "white-cat": "bell",
};
function setup(user: string) {
  ensureUser(user);
  if (!row("SELECT 1 FROM companion_home WHERE user_id=?", user)) {
    run(
      "INSERT INTO companion_home(user_id,name,last_active) VALUES(?,?,?)",
      user,
      "慢慢",
      now(),
    );
    if (!row("SELECT 1 FROM comics WHERE user_id=?", user))
      run("UPDATE pets SET species=? WHERE user_id=?", "capybara", user);
  }
}
function balance(user: string) {
  return Number(row("SELECT balance FROM users WHERE id=?", user).balance);
}
function spend(user: string, cost: number, event: string) {
  if (balance(user) < cost) throw new Error("学习积分不足，完成学习后再来吧。");
  run("UPDATE users SET balance=balance-? WHERE id=?", cost, user);
  run(
    "INSERT INTO ledger VALUES(?,?,?,?,?,?)",
    crypto.randomUUID(),
    user,
    event,
    "",
    -cost,
    now(),
  );
}
function addItem(user: string, id: string, quantity = 1) {
  run(
    "INSERT INTO inventory VALUES(?,?,?) ON CONFLICT(user_id,item_id) DO UPDATE SET quantity=quantity+excluded.quantity",
    user,
    id,
    quantity,
  );
}
function inventory(user: string) {
  return rows(
    "SELECT item_id,quantity FROM inventory WHERE user_id=? AND quantity>0",
    user,
  );
}
function consume(user: string, id: string) {
  if (
    !row(
      "SELECT quantity FROM inventory WHERE user_id=? AND item_id=? AND quantity>0",
      user,
      id,
    )
  )
    throw new Error("这个物品用完了，去积分商店补充吧。");
  run(
    "UPDATE inventory SET quantity=quantity-1 WHERE user_id=? AND item_id=?",
    user,
    id,
  );
}
export type CompanionSnapshot = {
  user_id: string;
  species: string;
  hunger: number;
  mood: number;
  xp: number;
  equipped: string[];
  name: string;
  adopted: boolean;
  level: number;
  energy: number;
  cleanliness: number;
  sleeping: boolean;
  awayDays: number;
  nannyUntil: string | null;
  nannyActive: boolean;
  inventory: { item_id: string; quantity: number }[];
  balance: number;
  shop: typeof supplies;
  signature: string;
  nextXp: number | null;
};
export function companion(user: string): CompanionSnapshot {
  setup(user);
  const p = row("SELECT * FROM pets WHERE user_id=?", user),
    h = row("SELECT * FROM companion_home WHERE user_id=?", user);
  const time = Date.now(),
    active = Date.parse(h.last_active),
    protectedUntil = h.nanny_until ? Date.parse(h.nanny_until) : 0;
  const absence = Math.max(0, time - Math.max(active, protectedUntil));
  const days = Math.floor(absence / 86400000),
    sleeping = days >= 3;
  return {
    ...p,
    name: h.name,
    adopted: !!h.adopted,
    level: companionLevel(p.xp),
    energy: Math.max(0, h.energy - days * 15),
    hunger: Math.max(0, p.hunger - days * 18),
    mood: Math.max(0, p.mood - days * 12),
    cleanliness: Math.max(0, h.cleanliness - days * 15),
    sleeping,
    awayDays: days,
    nannyUntil: h.nanny_until,
    nannyActive: protectedUntil > time,
    equipped: (JSON.parse(p.equipped) as string[]).filter(
      (id) =>
        !Object.values(signature).includes(id) || signature[p.species] === id,
    ),
    inventory: inventory(user),
    balance: balance(user),
    shop: supplies,
    signature: signature[p.species],
    nextXp: levelThresholds[companionLevel(p.xp)] ?? null,
  };
}
function markActive(user: string, p: ReturnType<typeof companion>) {
  run(
    "UPDATE pets SET hunger=?,mood=? WHERE user_id=?",
    p.hunger,
    p.mood,
    user,
  );
  run(
    "UPDATE companion_home SET energy=?,cleanliness=?,last_active=? WHERE user_id=?",
    p.energy,
    p.cleanliness,
    now(),
    user,
  );
}
export function adopt(user: string, species: string, name: string) {
  if (!["cat", "rabbit", "dog", "capybara", "sheep"].includes(species))
    throw new Error("请选择一位小伙伴。");
  name = name.trim();
  if (
    !name ||
    name.length > 16 ||
    /[<>\n]/.test(name) ||
    !localModeration(name).safe
  )
    throw new Error("名字需要 1–16 个字。");
  return transaction(() => {
    const p = companion(user);
    if (p.sleeping) throw new Error("请先温柔唤醒伙伴，再选择伙伴。");
    markActive(user, p);
    run("UPDATE pets SET species=? WHERE user_id=?", species, user);
    run(
      "UPDATE companion_home SET name=?,adopted=1 WHERE user_id=?",
      name,
      user,
    );
    return companion(user);
  });
}
export function careFor(user: string, action: string) {
  return transaction(() => {
    const p = companion(user);
    if (action === "wake") {
      if (!p.sleeping) throw new Error("伙伴现在很好，不需要唤醒。");
      run("UPDATE pets SET hunger=0,mood=0,xp=0 WHERE user_id=?", user);
      run(
        "UPDATE companion_home SET cleanliness=0,energy=0,last_active=?,awakenings=awakenings+1 WHERE user_id=?",
        now(),
        user,
      );
      const gift = signature[p.species];
      addItem(user, gift);
      return companion(user);
    }
    if (p.sleeping) throw new Error("伙伴在安心休眠，请先温柔唤醒。");
    if (!["feed", "pet", "clean", "play"].includes(action))
      throw new Error("未知的照顾动作。");
    const required = action === "clean" ? 2 : action === "play" ? 4 : 1;
    if (p.level < required) throw new Error(`Lv.${required} 解锁这个互动。`);
    markActive(user, p);
    if (action === "feed") {
      const id = p.inventory.some(
        (i) => i.item_id === "carrot" && i.quantity > 0,
      )
        ? "carrot"
        : "food";
      consume(user, id);
      run(
        "UPDATE pets SET hunger=MIN(100,hunger+20),mood=MIN(100,mood+5) WHERE user_id=?",
        user,
      );
    }
    if (action === "pet")
      run("UPDATE pets SET mood=MIN(100,mood+5) WHERE user_id=?", user);
    if (action === "clean") {
      consume(user, "soap");
      run(
        "UPDATE companion_home SET cleanliness=MIN(100,cleanliness+30) WHERE user_id=?",
        user,
      );
    }
    if (action === "play") {
      if (!p.inventory.some((i) => i.item_id === "mint-ball"))
        throw new Error("先在商店兑换薄荷弹力球吧。");
      run("UPDATE pets SET mood=MIN(100,mood+20) WHERE user_id=?", user);
      run(
        "UPDATE companion_home SET energy=MAX(0,energy-10) WHERE user_id=?",
        user,
      );
    }
    return companion(user);
  });
}
export function purchase(user: string, id: string) {
  return transaction(() => {
    const p = companion(user),
      item = supplies.find((i) => i.id === id);
    if (p.sleeping) throw new Error("先唤醒伙伴，再一起挑选物品吧。");
    if (!item) throw new Error("商品不存在。");
    if (p.sleeping) throw new Error("先唤醒伙伴，再一起挑选物品吧。");
    if (p.level < item.level) throw new Error(`Lv.${item.level} 解锁兑换。`);
    if (
      ["outfit", "toy"].includes(item.kind) &&
      p.inventory.some((i) => i.item_id === id)
    )
      throw new Error("已经收藏，无需重复兑换。");
    spend(user, item.price, "supplies:" + crypto.randomUUID());
    if (item.kind === "service") {
      const until = new Date(
        Math.max(Date.now(), p.nannyUntil ? Date.parse(p.nannyUntil) : 0) +
          3 * 86400000,
      ).toISOString();
      markActive(user, p);
      run(
        "UPDATE companion_home SET nanny_until=? WHERE user_id=?",
        until,
        user,
      );
    } else addItem(user, id);
    return companion(user);
  });
}
export function wear(user: string, id: string, remove = false) {
  return transaction(() => {
    const p = companion(user),
      item = supplies.find((i) => i.id === id);
    if (p.sleeping) throw new Error("先唤醒伙伴，再一起挑选物品吧。");
    if (!item || item.kind !== "outfit") throw new Error("请选择衣服。");
    if (!p.inventory.some((i) => i.item_id === id))
      throw new Error("尚未收藏。");
    if (p.level < 3) throw new Error("Lv.3 解锁穿戴。");
    const owner = Object.entries(signature).find(([_, v]) => v === id)?.[0];
    if (
      owner &&
      owner !== p.species &&
      !(owner === "cat" && p.species === "white-cat")
    )
      throw new Error("这是另一位伙伴的专属收藏。");
    const next = (p.equipped as string[]).filter(
      (i) =>
        i !== id &&
        (!["explorer-hat", "flower", "carrot-clip"].includes(id) ||
          !["explorer-hat", "flower", "carrot-clip"].includes(i)),
    );
    if (!remove) next.push(id);
    run(
      "UPDATE pets SET equipped=? WHERE user_id=?",
      JSON.stringify(next),
      user,
    );
    return companion(user);
  });
}
const rarityPool = [
  { rarity: "普通", weight: 65, items: ["carrot", "soap"] },
  { rarity: "稀有", weight: 25, items: ["signature"] },
  { rarity: "史诗", weight: 8, items: ["explorer-hat"] },
  { rarity: "传说", weight: 2, items: ["mint-ball", "signature"] },
];
export function boxHistory(user: string) {
  setup(user);
  return {
    history: rows(
      "SELECT id,item_id,rarity,cost,created FROM surprise_boxes WHERE user_id=? ORDER BY created DESC LIMIT 12",
      user,
    ),
    balance: balance(user),
    odds: rarityPool.map((p) => ({ rarity: p.rarity, percent: p.weight })),
    cost: 60,
  };
}
export function openBox(user: string, requestId: string) {
  if (!/^[a-f\d-]{36}$/.test(requestId)) throw new Error("无效的开启编号。");
  return transaction(() => {
    setup(user);
    const prior = row(
      "SELECT * FROM surprise_boxes WHERE user_id=? AND request_id=?",
      user,
      requestId,
    );
    if (prior) return { box: prior, pet: companion(user) };
    const p = companion(user);
    if (p.sleeping) throw new Error("先唤醒伙伴，再一起领取惊喜吧。");
    spend(user, 60, "box:" + requestId);
    const roll = randomInt(100);
    let sum = 0;
    const pool = rarityPool.find((r) => (sum += r.weight) > roll)!;
    let item = pool.items[randomInt(pool.items.length)];
    if (item === "signature") item = signature[p.species];
    const id = crypto.randomUUID();
    addItem(user, item);
    run(
      "INSERT INTO surprise_boxes VALUES(?,?,?,?,?,?,?)",
      id,
      user,
      requestId,
      item,
      pool.rarity,
      60,
      now(),
    );
    return {
      box: row("SELECT * FROM surprise_boxes WHERE id=?", id),
      pet: companion(user),
    };
  });
}

export const storyChoices = [
  {
    id: "wetland",
    title: "生态探险",
    english: "The changing wetland",
    category: "自然与环境",
    genre: "自然科学",
    idea: "湿地变化 wetland adapt habitat biodiversity conserve ecosystem drought",
    words: ["adapt", "habitat", "biodiversity"],
  },
  {
    id: "space",
    title: "宇宙来信",
    english: "A signal from space",
    category: "天文与科学",
    genre: "科幻",
    idea: "宇宙观测站 signal from space orbit gravity hypothesis signal observe evidence",
    words: ["orbit", "gravity", "hypothesis"],
  },
  {
    id: "history",
    title: "古城手记",
    english: "Beneath the old city",
    category: "历史与文明",
    genre: "人文历史",
    idea: "考古探索古城 artifact excavate civilization preserve fragment ancient",
    words: ["artifact", "excavate", "civilization"],
  },
] as const;
export async function createAdventure(
  user: string,
  input: { storyId?: string; exam?: string; idea?: string; rank?: string; count?: number; category?: string },
  onProgress?: (percent: number) => void,
) {
  setup(user);
  const selected =
    storyChoices.find((s) => s.id === input.storyId) || storyChoices[0];
  const exam = input.exam === "IELTS" ? "IELTS" : "TOEFL";
  const count = row(
    "SELECT COUNT(*) AS n FROM comics WHERE user_id=? AND created>?",
    user,
    new Date(Date.now() - 60000).toISOString(),
  ).n;
  if (count >= 5) throw new Error("故事生成有点频繁，稍等一分钟再来吧。");
  const p = companion(user);
  if (p.sleeping) throw new Error("先唤醒伙伴，再一起出发吧。");
  const examIdea =
    exam === "IELTS"
      ? (
          {
            wetland:
              "湿地 wetland environment sustainable resource adapt habitat protect",
            space:
              "天文台 observatory signal observe evidence orbit gravity hypothesis",
            history:
              "考古 archaeologist ancient preserve fragment artifact excavate civilization",
          } as Record<string, string>
        )[selected.id]
      : selected.idea;
  const rank = ["初级","中级","中高级","高级"].indexOf(input.rank ?? "");
  const wordLimit = input.count && [3,5,8].includes(input.count) ? input.count : undefined;
  const category = ["环境","文化","教育","科学与技术"].includes(input.category??"") ? input.category : "";
  const customIdea = input.idea?.trim();
  const comic = await generateComic({
    exam,
    difficulty: ["A2","B1","B2","C1"][rank] ?? (exam === "IELTS" ? "IELTS 5.5" : "TOEFL 80–100"),
    targetLimit: wordLimit,
    genre: customIdea ? category || "自选主题" : selected.genre,
    style: "像素",
    idea: ((customIdea || examIdea) + (category ? " "+category : "")).slice(0, 1000),
    cast: customIdea ? undefined : {
      pet: {
        species: p.species,
        name: p.name,
        equipped: p.equipped,
        outfitDescription: p.equipped
          .map((id) => supplies.find((i) => i.id === id)?.name)
          .filter(Boolean)
          .join(", "),
      },
      additional: [
        {
          name: p.name.toLowerCase() === "maya" ? "Alex" : "Maya",
          role: "curious explorer",
          appearance: "short black hair, orange jacket, mint backpack",
        },
      ],
    },
  }, {onProgress});
  const targets = comic.knowledge.slice(0,wordLimit);
  const tagged = {
    ...comic,
    ...(wordLimit ? {
      knowledge: targets,
      goals: comic.goals.slice(0,wordLimit),
      questions: comic.questions.filter(q=>targets.some(t=>t.id===q.knowledgeId)),
      panels: comic.panels.map(p=>({...p,targets:p.targets.filter(id=>targets.some(t=>t.id===id))})),
    } : {}),
    adventureStory: selected.id,
    adventureCustom: !!input.idea?.trim(),
  };
  transaction(() => {
    run(
      "INSERT INTO comics VALUES(?,?,?,?,?,0,?)",
      comic.id,
      user,
      JSON.stringify({ storyId: selected.id, exam }),
      JSON.stringify(tagged),
      "adventure-" + comic.id,
      now(),
    );
  });
  const { questions, ...safe } = tagged;
  return { comic: safe, storyId: selected.id, exam };
}
function lessonView(user: string, id: string) {
  const l = row(
    "SELECT * FROM adventure_lessons WHERE id=? AND user_id=?",
    id,
    user,
  );
  if (!l) throw new Error("学习记录不存在。");
  const c = loadComic(user, l.comic_id),
    k = c.knowledge[l.word_index];
  const request = JSON.parse(
    row("SELECT request FROM comics WHERE id=? AND user_id=?", c.id, user)
      .request,
  );
  const earned = l.earned;
  const common = {
    earned,
    id: l.id,
    comicId: c.id,
    index: l.word_index,
    total: c.knowledge.length,
    stage: l.stage,
    revision: l.revision,
    done: !!l.completed,
    last: l.last ? JSON.parse(l.last) : null,
    exam: request.exam || "TOEFL",
  };
  if (l.completed) return common;
  const prompt = k.example.replace(
    new RegExp(
      "\\b" + k.word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\b",
      "gi",
    ),
    "________",
  );
  return {
    ...common,
    prompt,
    meaning: k.meaning,
    ...(l.stage === "cloze"
      ? {
          word: k.word,
          options: [
            ...new Set([
              k.word,
              ...c.knowledge
                .filter((x) => x.id !== k.id)
                .slice(0, 2)
                .map((x) => x.word),
            ]),
          ].sort((a, b) => a.localeCompare(b)),
          knowledge: k,
        }
      : {}),
  };
}
export function companionHint(user: string, id: string) {
  if (companion(user).level < 5) throw new Error("Lv.5 解锁伙伴语境提示。");
  const l = row(
    "SELECT * FROM adventure_lessons WHERE id=? AND user_id=?",
    id,
    user,
  );
  if (!l || l.completed) throw new Error("学习记录不存在或已经完成。");
  const k = loadComic(user, l.comic_id).knowledge[l.word_index];
  const escaped = k.word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return {
    hint: k.context.replace(
      new RegExp("\\b" + escaped + "\\b", "gi"),
      "________",
    ),
    message: "想想伙伴经历的故事。没有选项，也不提示首字母。",
  };
}
export function beginLesson(user: string, comicId: string) {
  return transaction(() => {
    loadComic(user, comicId);
    const existing = row(
      "SELECT id FROM adventure_lessons WHERE user_id=? AND comic_id=? ORDER BY created DESC LIMIT 1",
      user,
      comicId,
    );
    if (existing) return lessonView(user, existing.id);
    run(
      "UPDATE comics SET read_done=1 WHERE id=? AND user_id=?",
      comicId,
      user,
    );
    const id = crypto.randomUUID();
    run(
      "INSERT INTO adventure_lessons(id,user_id,comic_id,created) VALUES(?,?,?,?)",
      id,
      user,
      comicId,
      now(),
    );
    return lessonView(user, id);
  });
}
export function answerLesson(
  user: string,
  id: string,
  answer: string,
  revision: number,
) {
  return transaction(() => {
    const l = row(
      "SELECT * FROM adventure_lessons WHERE id=? AND user_id=?",
      id,
      user,
    );
    if (!l || l.completed || l.revision !== revision)
      throw new Error("题目已更新，请刷新后重试。");
    const c = loadComic(user, l.comic_id),
      k = c.knowledge[l.word_index];
    const correct = answer.trim().toLowerCase() === k.word.toLowerCase();
    let stage = l.stage,
      index = l.word_index,
      done = 0,
      awarded = 0;
    const exam =
      JSON.parse(row("SELECT request FROM comics WHERE id=?", c.id).request)
        .exam || "TOEFL";
    if (correct && stage === "cloze") stage = "spell";
    else if (correct) {
      const first = !row(
        "SELECT 1 FROM recall_cards WHERE user_id=? AND knowledge_id=?",
        user,
        k.id,
      );
      const due = new Date(Date.now() + 86400000).toISOString();
      run(
        "INSERT OR IGNORE INTO recall_cards(user_id,knowledge_id,comic_id,exam,knowledge,due) VALUES(?,?,?,?,?,?)",
        user,
        k.id,
        c.id,
        exam,
        JSON.stringify(k),
        due,
      );
      run(
        "INSERT INTO mastery VALUES(?,?,4,0,1,?) ON CONFLICT(user_id,knowledge_id) DO UPDATE SET highest=4,mastered=1",
        user,
        k.id,
        k.word,
      );
      if (first) {
        awarded = grantPoints(user, "recall-master:" + k.id, 20);
        run("UPDATE pets SET xp=xp+20 WHERE user_id=?", user);
      }
      const p = companion(user);
      markActive(user, { ...p, energy: Math.min(100, p.energy + 5) });
      index++;
      stage = "cloze";
      done = index >= c.knowledge.length ? 1 : 0;
      run(
        "INSERT INTO study_activity VALUES(?,?,2) ON CONFLICT(user_id,day) DO UPDATE SET minutes=minutes+2",
        user,
        now().slice(0, 10),
      );
    }
    const last = {
      correct,
      awarded,
      word: correct && l.stage === "spell" ? k.word : undefined,
      message: correct
        ? l.stage === "cloze"
          ? "选对了！现在不看选项，再写一次。"
          : `拼写正确！${k.word} 已加入间隔复习。`
        : "再想一想，按照故事的语境试一次。",
    };
    run(
      "UPDATE adventure_lessons SET word_index=?,stage=?,revision=revision+1,completed=?,last=?,earned=earned+? WHERE id=?",
      index,
      stage,
      done,
      JSON.stringify(last),
      awarded,
      id,
    );
    return { ...lessonView(user, id), pet: companion(user) };
  });
}
export function recalls(user: string) {
  setup(user);
  return {
    due: rows(
      "SELECT * FROM recall_cards WHERE user_id=? AND due<=? ORDER BY due",
      user,
      now(),
    ).map((c) => ({ ...c, knowledge: JSON.parse(c.knowledge) })),
    upcoming: rows(
      "SELECT * FROM recall_cards WHERE user_id=? AND due>? ORDER BY due LIMIT 20",
      user,
      now(),
    ).map((c) => ({ ...c, knowledge: JSON.parse(c.knowledge) })),
  };
}
export function rateRecall(
  user: string,
  knowledgeId: string,
  rating: number,
  revision: number,
) {
  if (!Number.isInteger(rating) || rating < 0 || rating > 3)
    throw new Error("请选择回忆程度。");
  return transaction(() => {
    const card = row(
      "SELECT * FROM recall_cards WHERE user_id=? AND knowledge_id=?",
      user,
      knowledgeId,
    );
    if (
      !card ||
      card.revision !== revision ||
      Date.parse(card.due) > Date.now()
    )
      throw new Error("这张词卡尚未到期或已更新。");
    const interval = [
      10 / 1440,
      1,
      Math.max(3, card.interval_days * 2),
      Math.max(7, card.interval_days * 3),
    ][rating];
    run(
      "UPDATE recall_cards SET due=?,interval_days=?,revision=revision+1 WHERE user_id=? AND knowledge_id=?",
      new Date(Date.now() + interval * 86400000).toISOString(),
      interval,
      user,
      knowledgeId,
    );
    run(
      "INSERT INTO study_activity VALUES(?,?,0.5) ON CONFLICT(user_id,day) DO UPDATE SET minutes=minutes+0.5",
      user,
      now().slice(0, 10),
    );
    return recalls(user);
  });
}
export function progress(user: string) {
  setup(user);
  const lessons = rows(
    "SELECT id,content,request,created,read_done FROM comics WHERE user_id=? ORDER BY created DESC LIMIT 20",
    user,
  ).map((c) => ({
    id: c.id,
    title: JSON.parse(c.content).title,
    exam: JSON.parse(c.request).exam || "TOEFL",
    created: c.created,
    read: !!c.read_done,
    done: !!row(
      "SELECT completed FROM adventure_lessons WHERE user_id=? AND comic_id=? AND completed=1",
      user,
      c.id,
    ),
  }));
  const cards = rows(
    "SELECT exam,COUNT(*) AS count FROM recall_cards WHERE user_id=? GROUP BY exam",
    user,
  );
  const activity = rows(
    "SELECT day,minutes FROM study_activity WHERE user_id=? ORDER BY day DESC LIMIT 90",
    user,
  );
  let streak = 0;
  const d = new Date();
  if (!activity.some((a) => a.day === d.toISOString().slice(0, 10)))
    d.setUTCDate(d.getUTCDate() - 1);
  while (activity.some((a) => a.day === d.toISOString().slice(0, 10))) {
    streak++;
    d.setUTCDate(d.getUTCDate() - 1);
  }
  return {
    lessons,
    cards,
    activity,
    streak,
    mastered: cards.reduce((n, c) => n + c.count, 0),
    todayMinutes:
      activity.find((a) => a.day === now().slice(0, 10))?.minutes || 0,
    pet: companion(user),
  };
}
export function attendance(user:string,action?:string){
  const today=new Date(Date.now()+8*3600000).toISOString().slice(0,10);
  if(action==="stamp")run("INSERT OR IGNORE INTO daily_stamps VALUES(?,?)",user,today);
  const days=rows("SELECT day FROM daily_stamps WHERE user_id=?",user).map(r=>r.day);
  if(action && action!=="stamp"){
    run("INSERT OR IGNORE INTO stamp_rewards(user_id) VALUES(?)",user);
    if(action==="title"&&days.length>=3)run("UPDATE stamp_rewards SET title=1-title WHERE user_id=?",user);
    else if(action==="shelf"&&days.length>=45)run("UPDATE stamp_rewards SET shelf=1-shelf WHERE user_id=?",user);
    else if(["outfit2","outfit3"].includes(action)&&days.length>=15)run("UPDATE stamp_rewards SET outfit=? WHERE user_id=? AND outfit=0",Number(action.slice(-1)),user);
    else throw new Error("未达到打卡条件");
  }
  const rewards=row("SELECT * FROM stamp_rewards WHERE user_id=?",user);
  return {today,days,title:!!rewards?.title,shelf:!!rewards?.shelf,outfit:rewards?.outfit||0};
}
export function adventureSession(user: string) {
  setup(user);
  const current = companion(user);
  if (!current.sleeping) markActive(user, current);
  const u = row("SELECT * FROM users WHERE id=?", user);
  return {
    id: user,
    attendance:attendance(user),
    nickname: u.nickname,
    profile: JSON.parse(u.profile),
    pet: companion(user),
    progress: progress(user),
    balance: u.balance,
    stories: storyChoices,
  };
}
