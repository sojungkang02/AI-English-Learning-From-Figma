"use client";

import { useEffect, useRef, useState } from "react";
import {
  BookOpen,
  House,
  Heart,
  Gift,
  ShoppingBag,
  Puzzle,
  Leaf,
  Grid2X2,
  Menu,
  X,
  ArrowRight,
  Check,
  LockKeyhole,
  Volume2,
  Settings,
  RotateCcw,
  LoaderCircle,
  ChevronRight,
} from "lucide-react";
import { PixelPet, PixelItem, SceneArt, RoomArt } from "./components/PixelArt";
import { artwork, companionEmotion } from "@/lib/artwork";
import { ComicArtwork } from "./components/PetAvatar";
import type { Comic, Knowledge } from "@/lib/generation";

type View =
  | "home"
  | "topics"
  | "reader"
  | "practice"
  | "result"
  | "room"
  | "surprises"
  | "shop"
  | "review"
  | "report"
  | "companions"
  | "settings"
  | "help";
type Pet = {
  name: string;
  species: string;
  level: number;
  xp: number;
  nextXp: number | null;
  balance: number;
  hunger: number;
  mood: number;
  energy: number;
  cleanliness: number;
  sleeping: boolean;
  adopted: boolean;
  nannyActive: boolean;
  nannyUntil: string | null;
  awayDays: number;
  equipped: string[];
  inventory: { item_id: string; quantity: number }[];
  shop: any[];
  signature: string;
};
type Lesson = {
  id: string;
  comicId: string;
  index: number;
  total: number;
  stage: "cloze" | "spell";
  revision: number;
  done: boolean;
  prompt?: string;
  meaning?: string;
  word?: string;
  options?: string[];
  knowledge?: Knowledge;
  last?: { correct: boolean; awarded: number; word?: string; message: string };
  earned?: number;
  exam: string;
};
const friends = [
  {
    id: "cat",
    label: "猫咪",
    en: "CAT",
    personality: "好奇 · 独立",
    role: "好奇的小观察家",
    quote: "下一页藏着什么？",
    item: "bell",
    itemName: "铃铛项圈",
  },
  {
    id: "rabbit",
    label: "兔子",
    en: "RABBIT",
    personality: "活泼 · 热情",
    role: "活力满满的行动派",
    quote: "走吧！现在就出发！",
    item: "carrot-clip",
    itemName: "胡萝卜发夹",
  },
  {
    id: "dog",
    label: "狗狗",
    en: "DOG",
    personality: "忠诚 · 开朗",
    role: "永远可靠的同路人",
    quote: "我会一直陪着你。",
    item: "ribbon",
    itemName: "探险领结",
  },
  {
    id: "capybara",
    label: "水豚",
    en: "CAPYBARA",
    personality: "平静 · 松弛",
    role: "慢悠悠的安心伙伴",
    quote: "慢一点，也在向前呀。",
    item: "mint-scarf",
    itemName: "薄荷方巾",
  },
  {
    id: "sheep",
    label: "小羊",
    en: "SHEEP",
    personality: "温柔 · 体贴",
    role: "温柔细心的倾听者",
    quote: "今天也做得很好呢。",
    item: "flower",
    itemName: "小雏菊头饰",
  },
];
const navigation = [
  { id: "home", name: "今日探索", icon: House },
  { id: "topics", name: "主题学习", icon: BookOpen },
  { id: "review", name: "单词复习", icon: Grid2X2 },
  { id: "room", name: "宠物房间", icon: Heart },
  { id: "surprises", name: "惊喜盲盒", icon: Gift },
  { id: "shop", name: "积分商店", icon: ShoppingBag },
  { id: "report", name: "学习进度", icon: Puzzle },
  { id: "companions", name: "我的伙伴", icon: Leaf },
];
const scenes = [
  {
    id: "wetland",
    title: "生态探险",
    english: "The changing wetland",
    category: "自然与环境",
    description: "湿地发生了变化，动物们会如何适应？",
    words: ["adapt · v.", "habitat · n.", "biodiversity · n."],
  },
  {
    id: "space",
    title: "宇宙来信",
    english: "A signal from space",
    category: "天文与科学",
    description: "和观测站一起，寻找遥远的信号。",
    words: ["orbit · n.", "gravity · n.", "hypothesis · n."],
  },
  {
    id: "history",
    title: "古城手记",
    english: "Beneath the old city",
    category: "历史与文明",
    description: "一块碎陶片，藏着怎样的故事？",
    words: ["artifact · n.", "excavate · v.", "civilization · n."],
  },
];
async function api(path: string, body?: unknown) {
  const r = await fetch(
    "/api/" + path,
    body === undefined
      ? { cache: "no-store" }
      : {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        },
  );
  const json = await r.json();
  if (!r.ok) throw new Error(json.error || "暂时无法连接，请重试。");
  return json;
}
function Badge({
  children,
  tone = "neutral",
}: {
  children: React.ReactNode;
  tone?: string;
}) {
  return <span className={"badge " + tone}>{children}</span>;
}
function Heading({
  eyebrow,
  title,
  description,
  aside,
}: {
  eyebrow: string;
  title: string;
  description?: string;
  aside?: React.ReactNode;
}) {
  return (
    <div className="page-heading">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
        {description && <p className="subtitle">{description}</p>}
      </div>
      {aside && <div className="heading-aside">{aside}</div>}
    </div>
  );
}
function Steps({ step }: { step: number }) {
  return (
    <ol className="learning-steps" aria-label="学习进度">
      {["① 阅读漫画", "② 语境填空", "③ 主动拼写"].map((label, i) => (
        <li
          key={label}
          className={i + 1 === step ? "current" : i + 1 < step ? "done" : ""}
        >
          <span>{label}</span>
          <span className="pixel-type">
            {i + 1 < step ? "DONE" : i + 1 === step ? `${step}/3` : "NEXT"}
          </span>
        </li>
      ))}
    </ol>
  );
}
function Meters({
  pet,
  experience = false,
}: {
  pet: Pet;
  experience?: boolean;
}) {
  return (
    <div className="meters">
      {[
        { label: "饱食度", value: pet.hunger, color: "orange" },
        { label: "心情", value: pet.mood, color: "mint" },
        { label: "清洁度", value: pet.cleanliness, color: "yellow" },
        { label: "精力", value: pet.energy, color: "purple" },
        ...(experience
          ? [
              {
                label: pet.nextXp
                  ? `到 Lv.${pet.level + 1} · 下一段成长`
                  : "Lv.5 · 最懂你的朋友",
                value: pet.nextXp
                  ? Math.min(100, Math.round((pet.xp / pet.nextXp) * 100))
                  : 100,
                color: "orange",
              },
            ]
          : []),
      ].map((m) => (
        <div className="meter" key={m.label}>
          <div>
            <span>{m.label}</span>
            <span>
              {experience && m.label.startsWith("到")
                ? `${pet.xp} / ${pet.nextXp}`
                : `${m.value}/100`}
            </span>
          </div>
          <progress
            className={m.color}
            max="100"
            value={m.value}
            aria-label={m.label}
          />
        </div>
      ))}
    </div>
  );
}
function Vocabulary({
  knowledge,
  exam,
}: {
  knowledge: Knowledge;
  exam: string;
}) {
  return (
    <section className="paper vocabulary">
      <p className="muted">本次目标词</p>
      <h2>{knowledge.word}</h2>
      <div className="badge-row">
        <Badge tone="mint">{exam}</Badge>
        <span className="muted">{knowledge.ipa}</span>
      </div>
      <h3>{knowledge.meaning}</h3>
      <p className="muted">在故事里理解，在回忆中掌握。</p>
      <div className="word-collocation">{knowledge.collocations[0]}</div>
    </section>
  );
}

export default function Page() {
  const [view, setView] = useState<View>("home"),
    [session, setSession] = useState<any>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [toast, setToast] = useState(""),
    [mobile, setMobile] = useState(false);
  const [exam, setExam] = useState("TOEFL"),
    [story, setStory] = useState("wetland"),
    [filter, setFilter] = useState("全部主题"),
    [idea, setIdea] = useState(""),
    [comic, setComic] = useState<
      (Comic & { adventureCustom?: boolean }) | null
    >(null),
    [lesson, setLesson] = useState<Lesson | null>(null),
    [answer, setAnswer] = useState(""),
    [wordCard, setWordCard] = useState<Knowledge | null>(null);
  const [selectedFriend, setSelectedFriend] = useState("capybara"),
    [friendName, setFriendName] = useState("慢慢"),
    [shopFilter, setShopFilter] = useState("全部"),
    [recall, setRecall] = useState<any>(null),
    [revealed, setRevealed] = useState(false),
    [boxes, setBoxes] = useState<any>(null),
    [box, setBox] = useState<any>(null),
    [boxPhase, setBoxPhase] = useState<"idle" | "shaking" | "open">("idle"),
    [nickname, setNickname] = useState(""),
    [goal, setGoal] = useState(10),
    [resultPoints, setResultPoints] = useState(0),
    [hint, setHint] = useState("");
  const lock = useRef(false),
    boxRequest = useRef<string | null>(null),
    mounted = useRef(true);
  const pet: Pet | undefined = session?.pet,
    stats = session?.progress;
  const selectedStory = scenes.find((s) => s.id === story)!;
  async function refresh() {
    const s = await api("adventure/session");
    setSession(s);
    return s;
  }
  useEffect(() => {
    mounted.current = true;
    refresh().catch((e) => setError(e.message));
    return () => {
      mounted.current = false;
    };
  }, []);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 4500);
    return () => clearTimeout(t);
  }, [toast]);
  async function task(work: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      await work();
    } catch (e) {
      setError(e instanceof Error ? e.message : "暂时无法完成，请重试。");
    } finally {
      lock.current = false;
      if (mounted.current) setBusy(false);
    }
  }
  async function navigate(next: View) {
    setView(next);
    setMobile(false);
    setError("");
    setWordCard(null);
    window.scrollTo({ top: 0 });
    if (next === "settings") {
      setNickname(session?.nickname || "");
      setGoal(session?.profile?.minutes || 10);
    }
    if (next === "companions" && pet) {
      setSelectedFriend(pet.adopted ? pet.species : "capybara");
      setFriendName(pet.name);
    }
    if (next === "review") {
      setRevealed(false);
      await task(async () => setRecall(await api("recall")));
    }
    if (next === "surprises")
      await task(async () => {
        setBoxes(await api("surprises"));
      });
  }
  async function generate() {
    await task(async () => {
      const result = await api("adventure/create", {
        storyId: story,
        exam,
        idea,
      });
      setComic(result.comic);
      setLesson(null);
      setAnswer("");
      setResultPoints(0);
      setView("reader");
      await refresh();
      window.scrollTo({ top: 0 });
    });
  }
  async function startLesson() {
    if (!comic) return;
    await task(async () => {
      const q = await api("adventure/start", { comicId: comic.id });
      setLesson(q);
      setAnswer("");
      setHint("");
      setView(q.done ? "result" : "practice");
      await refresh();
      window.scrollTo({ top: 0 });
    });
  }
  async function submit() {
    if (!lesson || !answer.trim()) return;
    await task(async () => {
      const q = await api("adventure/answer", {
        lessonId: lesson.id,
        revision: lesson.revision,
        answer,
      });
      setLesson(q);
      if (q.last.correct) {
        setAnswer("");
        setHint("");
        setResultPoints(q.earned ?? resultPoints + (q.last.awarded || 0));
        if (q.done) setView("result");
      }
      await refresh();
    });
  }
  async function interact(action: string) {
    await task(async () => {
      await api("companion/care", { action });
      await refresh();
      setToast(
        (
          {
            feed: "吃饱一点，冒险也更有力气。",
            pet: "收到你的摸摸，心情 +5！",
            clean: "泡泡洗掉了小泥点。",
            play: "和你一起玩，心情 +20！",
            wake: "欢迎回来！收藏都还在，送你一份安慰惊喜。",
          } as any
        )[action],
      );
    });
  }
  async function buy(item: any) {
    await task(async () => {
      await api("companion/buy", { itemId: item.id });
      await refresh();
      setToast(
        item.kind === "service"
          ? "保姆已开始照顾伙伴，持续 3 天。"
          : "兑换成功，已放入小抽屉。",
      );
    });
  }
  async function openSurprise() {
    await task(async () => {
      boxRequest.current ??= crypto.randomUUID();
      const r = await api("surprises/open", { requestId: boxRequest.current });
      boxRequest.current = null;
      setBox(r.box);
      setBoxPhase("shaking");
      await refresh();
      setBoxes(await api("surprises"));
    });
  }
  useEffect(() => {
    if (boxPhase !== "shaking") return;
    const t = setTimeout(() => setBoxPhase("open"), 950);
    return () => clearTimeout(t);
  }, [boxPhase]);
  async function loadHistory(id: string) {
    await task(async () => {
      const r = await api("comics/" + id);
      setComic(r.comic);
      setStory(
        r.comic.adventureStory ||
          (r.comic.topic === "天文与科学"
            ? "space"
            : r.comic.topic === "历史与文明"
              ? "history"
              : "wetland"),
      );
      setExam(r.comic.difficulty.startsWith("IELTS") ? "IELTS" : "TOEFL");
      setLesson(null);
      setView("reader");
      window.scrollTo({ top: 0 });
    });
  }
  function speak(text: string) {
    if (typeof speechSynthesis === "undefined") {
      setToast("当前浏览器不支持朗读。");
      return;
    }
    speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "en-US";
    utterance.rate = 0.85;
    speechSynthesis.speak(utterance);
  }
  function highlight(text: string) {
    if (!comic) return text;
    const words = comic.knowledge.map((k) =>
      k.word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
    );
    return text
      .split(new RegExp("(" + words.join("|") + ")", "gi"))
      .map((p, i) => {
        const k = comic.knowledge.find(
          (k) => k.word.toLowerCase() === p.toLowerCase(),
        );
        return k ? (
          <button
            key={i}
            className="inline-word"
            onClick={() => setWordCard(k)}
          >
            {p}
          </button>
        ) : (
          <span key={i}>{p}</span>
        );
      });
  }
  const active =
    view === "reader" || view === "practice" || view === "result"
      ? "topics"
      : view;
  const due = recall?.due?.[0];
  const friend = friends.find((f) => f.id === pet?.species) || friends[3];
  const owned = (id: string) =>
    pet?.inventory.find((i) => i.item_id === id)?.quantity || 0;
  const heroPet = pet ? (
    <PixelPet
      species={pet.species}
      equipped={pet.equipped}
      level={pet.level}
      emotion={companionEmotion(pet)}
      showEmotion={
        pet.sleeping ||
        pet.hunger < 35 ||
        pet.cleanliness < 45 ||
        pet.energy < 30 ||
        pet.mood < 35 ||
        pet.mood >= 95
      }
    />
  ) : (
    <PixelPet />
  );
  const inventoryPanel = pet && (
    <section className="paper drawer">
      <div className="section-heading">
        <h2>已保存的物品</h2>
        <Badge tone="mint">始终保留，不随休眠清空</Badge>
      </div>
      {pet.inventory.filter((i) => i.quantity > 0).length ? (
        <div className="inventory-grid">
          {pet.inventory
            .filter((i) => i.quantity > 0)
            .map((i) => {
              const item = pet.shop.find((s) => s.id === i.item_id);
              return (
                <div className="inventory-item" key={i.item_id}>
                  <PixelItem kind={item?.icon || "carrot"} />
                  <div>
                    <strong>
                      {item?.name ||
                        (i.item_id === "food" ? "胡萝卜" : "已收藏物品")}{" "}
                      ×{i.quantity}
                    </strong>
                    <p className="muted">
                      {item?.level > pet.level
                        ? `Lv.${item.level} 可用`
                        : "已收藏 · 可以使用"}
                    </p>
                    {item?.kind === "outfit" && (
                      <button
                        className="text-button"
                        disabled={busy || pet.sleeping || pet.level < 3}
                        onClick={() =>
                          task(async () => {
                            await api("companion/wear", {
                              itemId: i.item_id,
                              remove: pet.equipped.includes(i.item_id),
                            });
                            await refresh();
                            setToast("伙伴的装扮已保存。");
                          })
                        }
                      >
                        {pet.equipped.includes(i.item_id) ? "脱下" : "穿戴"}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
        </div>
      ) : (
        <p className="muted">小抽屉还是空的，完成学习后去挑一件吧。</p>
      )}
    </section>
  );
  return (
    <div className="comiclingo-app">
      <a className="skip-link" href="#main-content">
        跳到内容
      </a>
      {mobile && (
        <button
          className="sidebar-scrim"
          aria-label="关闭导航"
          onClick={() => setMobile(false)}
        />
      )}
      <aside className={"sidebar " + (mobile ? "is-open" : "")}>
        <button className="brand" onClick={() => navigate("home")}>
          <BookOpen aria-hidden="true" />
          <span>ComicLingo</span>
        </button>
        <p className="brand-caption">一格漫画，一点成长。</p>
        <nav aria-label="主导航">
          {navigation.map((n) => (
            <button
              key={n.id}
              className={"nav-item " + (active === n.id ? "active" : "")}
              aria-current={active === n.id ? "page" : undefined}
              onClick={() => navigate(n.id as View)}
            >
              <n.icon size={19} aria-hidden="true" />
              <span>{n.name}</span>
            </button>
          ))}
        </nav>
        <div className="sidebar-note">
          <p className="pixel-type">LITTLE BY LITTLE</p>
          <p>
            不必一次学会所有。
            <br />
            今天，也和伙伴前进一点。
          </p>
          <span />
        </div>
        <button className="help-link" onClick={() => navigate("help")}>
          <Heart size={17} />
          帮助与陪伴指南
        </button>
      </aside>
      <div className="workspace">
        <header className="topbar">
          <div className="breadcrumb">
            <button
              className="mobile-menu"
              aria-label="打开导航"
              onClick={() => setMobile(!mobile)}
            >
              <Menu />
            </button>
            <span className="mint-square" />
            <span>
              我的学习空间 /{" "}
              {navigation.find((n) => n.id === active)?.name ||
                ({ help: "帮助与陪伴指南", settings: "学习设置" } as any)[view]}
            </span>
          </div>
          <div className="top-actions">
            <button className="points" onClick={() => navigate("report")}>
              <Puzzle size={21} fill="currentColor" />
              <strong>{session?.balance ?? 0}</strong>
              <span>学习积分</span>
            </button>
            <span className="top-divider" />
            <button
              className="user-button"
              onClick={() => navigate("settings")}
              aria-label="学习设置"
            >
              <span className="user-initial">
                {session?.nickname?.[0] || "L"}
              </span>
              <span>{session?.nickname || "小林同学"}</span>
            </button>
          </div>
        </header>
        <main id="main-content" className="content" aria-busy={busy}>
          {error && (
            <div className="error-banner" role="alert">
              <span>{error}</span>
              <button aria-label="关闭错误" onClick={() => setError("")}>
                <X size={18} />
              </button>
            </div>
          )}
          {!session && !error && (
            <div className="loading-state">
              <LoaderCircle className="spin" /> 正在打开你的小世界…
            </div>
          )}
          {view === "home" && (
            <>
              <Heading
                eyebrow="A LITTLE ADVENTURE, EVERY DAY"
                title="嗨，今天想探索什么？"
                description={`和${pet?.name || "慢慢"}一起，把今天的 ${session?.profile?.minutes || 10} 分钟，变成一段小小的冒险。`}
                aside={
                  stats?.streak > 0 ? (
                    <Badge tone="yellow">连续学习 {stats.streak} 天</Badge>
                  ) : (
                    <Badge tone="yellow">今天也前进一点</Badge>
                  )
                }
              />
              <div className="home-grid">
                <div className="home-main">
                  <section className="hero">
                    <div className="hero-copy">
                      <p className="pixel-type">NEXT STOP: THE WILD</p>
                      <h2>
                        打开漫画，
                        <br />
                        去森林里学英语。
                      </h2>
                      <p className="muted">
                        AI 故事 × 真实考试词汇
                        <br />
                        从读懂，到真正记住。
                      </p>
                      <div className="badge-row">
                        <Badge tone="mint">TOEFL</Badge>
                        <Badge tone="yellow">IELTS</Badge>
                      </div>
                      <button
                        className="button primary"
                        onClick={() => navigate("topics")}
                      >
                        <ArrowRight />
                        选择今天的主题
                      </button>
                    </div>
                    <div className="hero-visual">
                      <SceneArt
                        purpose="home"
                        species={pet?.species}
                        equipped={pet?.equipped || []}
                      />
                      <p>约 10 分钟 · 3 个步骤</p>
                    </div>
                  </section>
                  <div className="stats-grid">
                    <section className="paper stat">
                      <p>已完成故事</p>
                      <strong className="pixel-type">
                        {String(
                          stats?.lessons.filter((l: any) => l.done).length || 0,
                        ).padStart(2, "0")}
                      </strong>
                      <small>每段故事都是新发现</small>
                    </section>
                    <section className="paper stat">
                      <p>学习积分</p>
                      <strong className="pixel-type">
                        {session?.balance || 0}
                      </strong>
                      <small>努力可以换来小惊喜</small>
                    </section>
                    <section className="paper stat">
                      <p>今日目标</p>
                      <strong className="pixel-type">
                        {stats?.todayMinutes || 0} /{" "}
                        {session?.profile?.minutes || 10}
                      </strong>
                      <small>分钟 · 再学一点就达标</small>
                    </section>
                  </div>
                </div>
                <section className="paper home-companion">
                  <div className="section-heading">
                    <h2>{pet?.name || "慢慢"}</h2>
                    <Badge tone="yellow">
                      Lv.{pet?.level || 1} · {friend.label}
                    </Badge>
                  </div>
                  <div className="pet-portrait yellow">{heroPet}</div>
                  <p className="pet-quote">“{friend.quote}”</p>
                  {pet && <Meters pet={pet} />}
                  <button
                    className="button"
                    onClick={() =>
                      navigate(pet?.adopted ? "room" : "companions")
                    }
                  >
                    {pet?.adopted ? "去看看" + pet.name : "选择我的伙伴"}
                  </button>
                </section>
              </div>
              <div className="home-bottom">
                <section className="paper gift-callout">
                  <PixelItem />
                  <div>
                    <h2>学习有惊喜</h2>
                    <p className="muted">
                      60 积分 / 次<br />
                      只奖励学习，不售卖运气。
                    </p>
                  </div>
                  <button
                    className="button"
                    onClick={() => navigate("surprises")}
                  >
                    探索盲盒
                  </button>
                </section>
                <section className="paper learning-intro">
                  <div className="section-heading">
                    <h2>三个小步骤，记得更牢</h2>
                    <span className="muted">完成第 ③ 步才加入间隔复习</span>
                  </div>
                  <div className="intro-steps">
                    {[
                      ["01", "读漫画", "在故事中理解单词"],
                      ["02", "填空练习", "用语境巩固记忆"],
                      ["03", "主动拼写", "独立写出，进入复习"],
                    ].map((s) => (
                      <div key={s[0]}>
                        <h3>
                          <span className="pixel-type">{s[0]}</span>
                          {s[1]}
                        </h3>
                        <p className="muted">{s[2]}</p>
                      </div>
                    ))}
                  </div>
                </section>
              </div>
              {!!stats?.lessons.length && (
                <section className="paper recent">
                  <h2>继续你的故事</h2>
                  {stats.lessons.slice(0, 3).map((l: any) => (
                    <button
                      className="history-row"
                      key={l.id}
                      onClick={() => loadHistory(l.id)}
                    >
                      <BookOpen size={17} />
                      <span>{l.title}</span>
                      <Badge tone={l.done ? "mint" : "neutral"}>
                        {l.done ? "已完成" : "继续阅读"}
                      </Badge>
                      <ArrowRight size={16} />
                    </button>
                  ))}
                </section>
              )}
            </>
          )}
          {view === "topics" && (
            <>
              <Heading
                eyebrow="PICK YOUR NEXT CHAPTER"
                title="今天，去哪里冒险？"
                description="先选考试词库，再找一个你感兴趣的故事。每个单词，都有自己的语境。"
              />
              <div className="topic-controls">
                <div className="exam-tabs" role="group" aria-label="考试词库">
                  {["TOEFL", "IELTS"].map((e) => (
                    <button
                      key={e}
                      aria-pressed={exam === e}
                      className={exam === e ? "selected" : ""}
                      onClick={() => setExam(e)}
                    >
                      {e}
                    </button>
                  ))}
                </div>
                <div className="topic-filters">
                  {["全部主题", "自然科学", "人文历史"].map((f) => (
                    <button
                      key={f}
                      className={"badge " + (filter === f ? "peach" : "")}
                      aria-pressed={filter === f}
                      onClick={() => setFilter(f)}
                    >
                      {f}
                    </button>
                  ))}
                  <span className="muted">3 段精选故事</span>
                </div>
              </div>
              <div className="story-grid">
                {scenes
                  .filter(
                    (s) =>
                      filter === "全部主题" ||
                      (filter === "人文历史"
                        ? s.id === "history"
                        : s.id !== "history"),
                  )
                  .map((s) => (
                    <button
                      className={
                        "story-card paper " + (story === s.id ? "selected" : "")
                      }
                      key={s.id}
                      aria-pressed={story === s.id}
                      onClick={() => setStory(s.id)}
                    >
                      <SceneArt scene={s.id} />
                      <div className="story-copy">
                        <div className="section-heading">
                          <Badge tone={s.id === "wetland" ? "mint" : "neutral"}>
                            {s.category}
                          </Badge>
                          <span className="muted">
                            {story === s.id ? "已选择 · " : ""}约 10 分钟
                          </span>
                        </div>
                        <h2>{s.title}</h2>
                        <p className="muted story-english">{s.english}</p>
                        <p>{s.description}</p>
                        <div className="word-preview">
                          <p className="muted">{exam} 主题词 · 词性预览</p>
                          {(exam === "IELTS" && s.id === "wetland"
                            ? [
                                "environment · n.",
                                "sustainable · adj.",
                                "resource · n.",
                              ]
                            : s.words
                          ).map((w) => (
                            <strong key={w}>{w}</strong>
                          ))}
                        </div>
                      </div>
                    </button>
                  ))}
              </div>
              <div className="adventure-launch">
                <PixelPet species={pet?.species} level={pet?.level} />
                <div>
                  <h2>
                    {pet?.name || "伙伴"}准备好了：{selectedStory.title}
                  </h2>
                  <p className="muted">
                    {exam}。读漫画 → 填空 → 主动拼写，完成后才加入复习。
                  </p>
                </div>
                <button
                  className="button primary"
                  disabled={busy || !session}
                  onClick={generate}
                >
                  {busy ? <LoaderCircle className="spin" /> : <ArrowRight />}
                  {busy ? "正在创作故事…" : "开始这段冒险"}
                </button>
              </div>
              <section
                className="paper comic-style-examples"
                aria-label="漫画画风示例"
              >
                <div className="section-heading">
                  <h2>漫画画风示例</h2>
                  <span className="muted">Maya 与伙伴的湿地探险</span>
                </div>
                <p className="muted">
                  四格参考插画，看看下一段冒险的模样。以下为画风示例，不是本次生成结果。
                </p>
                <div className="comic-example-grid">
                  {artwork.examples.map((src, i) => (
                    <figure key={src}>
                      <img
                        src={src}
                        alt={`湿地漫画画风示例 ${i + 1}`}
                        width="408"
                        height="188"
                        loading="lazy"
                      />
                      <figcaption>
                        <span className="pixel-type">
                          {String(i + 1).padStart(2, "0")}
                        </span>{" "}
                        {
                          [
                            "观察湿地的水位",
                            "记录伙伴的发现",
                            "沿着栈道去探索",
                            "在故事里慢慢成长",
                          ][i]
                        }
                      </figcaption>
                    </figure>
                  ))}
                </div>
              </section>
              <details className="custom-story paper">
                <summary>
                  有自己的想法？自定义下一段故事{" "}
                  <span className="muted">可选</span>
                </summary>
                <label htmlFor="story-idea">你的冒险设想</label>
                <textarea
                  id="story-idea"
                  value={idea}
                  maxLength={1000}
                  onChange={(e) => setIdea(e.target.value)}
                  placeholder="例如：和伙伴去湿地寻找新家，重点学习 adapt、habitat…"
                />
                <p className="muted">
                  留空使用所选主题。默认使用本地主题生成；任意创作与 AI
                  作画需要在服务器配置模型。
                </p>
              </details>
              <p className="footnote">
                <BookOpen size={18} />
                词库随考试难度切换。预览为主题示例，实际目标词以生成的故事为准。
              </p>
            </>
          )}
          {view === "reader" && comic && (
            <>
              <Heading
                eyebrow={
                  "YOUR CHAPTER / " + selectedStory.english.toUpperCase()
                }
                title="① 读一段漫画，发现一个新词。"
                description="跟着故事慢慢看。点击橙色单词，发现它的含义与用法。"
                aside={<Badge tone="mint">{exam} · 英语小冒险</Badge>}
              />
              <Steps step={1} />
              <div className="reader-layout">
                <div>
                  <div className="comic-grid">
                    {comic.panels.map((p, i) => (
                      <article className="comic-panel" key={p.id}>
                        {p.artMode === "remote" ? (
                          <ComicArtwork panel={p} />
                        ) : p.image ? (
                          <div className="comic-artwork">
                            <img src={p.image} alt={p.scene} />
                            <PixelPet
                              className="generated-comic-pet"
                              species={p.cast?.pet.species}
                              equipped={p.cast?.pet.equipped}
                              emotion={p.petState?.emotion}
                            />
                          </div>
                        ) : (
                          <SceneArt
                            scene={story}
                            panel={i}
                            species={comic.cast?.pet.species || pet?.species}
                            equipped={comic.cast?.pet.equipped || []}
                          />
                        )}
                        <div className="panel-copy">
                          <div className="section-heading">
                            <span className="pixel-type">
                              {i % 2 ? "MAYA" : pet?.name || "COMPANION"}
                            </span>
                            <div className="panel-tools">
                              <span className="pixel-type">
                                {String(i + 1).padStart(2, "0")}
                              </span>
                              <button
                                aria-label={"朗读第 " + (i + 1) + " 格"}
                                onClick={() => speak(p.dialogue)}
                              >
                                <Volume2 size={15} />
                              </button>
                            </div>
                          </div>
                          <p>{highlight(p.dialogue)}</p>
                          <details>
                            <summary>查看中文提示</summary>
                            <p className="muted">{p.chinese}</p>
                          </details>
                        </div>
                      </article>
                    ))}
                  </div>
                  <div className="reader-actions">
                    <p className="muted">先理解故事，不用急着背诵。</p>
                    <button
                      className="button primary"
                      disabled={busy}
                      onClick={startLesson}
                    >
                      <ArrowRight />
                      读懂了，去填空
                    </button>
                  </div>
                </div>
                <aside className="learning-aside">
                  <Vocabulary
                    knowledge={wordCard || comic.knowledge[0]}
                    exam={exam}
                  />
                  <div className="paper peach notice">
                    <h3>
                      <LockKeyhole size={17} />
                      尚未加入复习
                    </h3>
                    <p className="muted">
                      阅读只是第一步。完成填空和第 ③ 步独立拼写后，单词才会进入
                      SRS。
                    </p>
                  </div>
                  <div className="companion-whisper">
                    <PixelPet species={pet?.species} level={pet?.level} />
                    <p>
                      “环境在变，
                      <br />
                      我们也可以慢慢适应。”
                    </p>
                  </div>
                  <p className="art-disclosure">
                    {comic.imageMode === "remote"
                      ? "AI 生成内容，请结合语境学习。"
                      : "当前为本地主题故事与示意插画；未启用远程 AI 作画。"}
                  </p>
                </aside>
              </div>
            </>
          )}
          {view === "practice" && lesson && !lesson.done && (
            <>
              <Heading
                eyebrow={
                  lesson.stage === "cloze"
                    ? "PRACTICE IN CONTEXT"
                    : "MAKE IT YOURS"
                }
                title={
                  lesson.stage === "cloze"
                    ? "② 这句话，少了哪个词？"
                    : "③ 不看选项，也能想起来。"
                }
                description={
                  lesson.stage === "cloze"
                    ? "回到刚才的故事。根据语境，选择最合适的单词。"
                    : "提示收起来了。试着独立写出这个单词。"
                }
                aside={
                  <Badge tone="mint">
                    {lesson.exam} · {lesson.index + 1} / {lesson.total} 个词
                  </Badge>
                }
              />
              <Steps step={lesson.stage === "cloze" ? 2 : 3} />
              <div className="practice-layout">
                <section className="paper practice-card">
                  <div className="section-heading">
                    <Badge tone="peach">
                      {lesson.stage === "cloze"
                        ? "语境填空 · 单选"
                        : "主动回忆 · 无选项"}
                    </Badge>
                    <span className="muted">
                      {lesson.index + 1} / {lesson.total}
                    </span>
                  </div>
                  {lesson.stage === "cloze" ? (
                    <div className="context-note mint">
                      <PixelPet species={pet?.species} level={pet?.level} />
                      <div>
                        <p className="pixel-type">BACK IN THE STORY</p>
                        <p>
                          想一想漫画里的场景。哪个单词，能把这句话补充完整？
                        </p>
                      </div>
                    </div>
                  ) : (
                    <h2 className="recall-prompt">
                      请写出表示「{lesson.meaning}」的英文单词。
                    </h2>
                  )}
                  <p
                    className="practice-sentence"
                    data-testid="practice-prompt"
                  >
                    {lesson.prompt}
                  </p>
                  {lesson.stage === "cloze" ? (
                    <div className="answer-options">
                      {lesson.options?.map((option, i) => (
                        <button
                          key={option}
                          className={
                            "answer-option " +
                            (answer === option ? "selected" : "")
                          }
                          aria-pressed={answer === option}
                          onClick={() => setAnswer(option)}
                        >
                          <span className="pixel-type">{"ABC"[i]}</span>
                          {option}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <label className="spelling-label">
                      你的答案
                      <input
                        autoFocus
                        key={lesson.index + "-" + lesson.stage}
                        aria-label="独立拼写"
                        autoComplete="off"
                        autoCapitalize="off"
                        spellCheck={false}
                        value={answer}
                        onChange={(e) => setAnswer(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && !busy) submit();
                        }}
                        placeholder="在这里写出单词…"
                      />
                      <span className="muted">本轮无选项、无首字母提示。</span>
                    </label>
                  )}
                  {lesson.last && (
                    <p
                      className={
                        "answer-feedback " +
                        (lesson.last.correct ? "correct" : "incorrect")
                      }
                      role="status"
                    >
                      {lesson.last.correct ? (
                        <Check size={19} />
                      ) : (
                        <RotateCcw size={18} />
                      )}{" "}
                      {lesson.last.message}
                    </p>
                  )}
                  <div className="practice-actions">
                    <p className="muted">慢慢来，想一想，再写一次。</p>
                    <button
                      className="button primary"
                      disabled={busy || !answer.trim()}
                      onClick={submit}
                    >
                      <ArrowRight />
                      {lesson.stage === "cloze"
                        ? "确认，去主动拼写"
                        : "确认我的拼写"}
                    </button>
                  </div>
                </section>
                <aside className="learning-aside">
                  {lesson.stage === "cloze" && lesson.knowledge ? (
                    <Vocabulary
                      knowledge={lesson.knowledge}
                      exam={lesson.exam}
                    />
                  ) : (
                    <section className="paper yellow recall-companion">
                      {heroPet}
                      <h2>我会在这里等你。</h2>
                      <p className="muted">
                        不需要一次就记住。
                        <br />
                        再试一次，就是进步。
                      </p>
                      {pet && pet.level >= 5 && (
                        <div className="companion-hint">
                          <button
                            className="button"
                            disabled={busy}
                            onClick={() =>
                              task(async () => {
                                const result = await api("adventure/hint", {
                                  lessonId: lesson.id,
                                });
                                setHint(result.hint);
                              })
                            }
                          >
                            请伙伴给个语境提示
                          </button>
                          {hint && (
                            <p className="muted" role="status">
                              {hint}
                            </p>
                          )}
                        </div>
                      )}
                    </section>
                  )}
                  <div className="paper peach notice">
                    <Badge>尚未加入 SRS</Badge>
                    <p className="muted">
                      只有第 ③
                      步主动拼写成功，才会加入间隔复习并获得学习积分。每个新词最多奖励一次，每日最多
                      200 积分。
                    </p>
                  </div>
                </aside>
              </div>
            </>
          )}
          {view === "result" && lesson && (
            <>
              <Heading
                eyebrow="YOU MADE IT YOURS"
                title="③ 不看选项，也能想起来。"
                description="独立拼写完成。这一次，单词真的从故事里走进了你的记忆。"
                aside={<Badge tone="mint">已完成 · 3 / 3</Badge>}
              />
              <Steps step={4} />
              <div className="result-layout">
                <section className="paper result-main">
                  <Badge tone="peach">主动回忆 · 已完成</Badge>
                  <h2>小小的坚持，大大的进步。</h2>
                  <p>本次完成了 {lesson.total} 个单词的语境填空与独立拼写。</p>
                  <div className="success-note mint">
                    <Check />
                    <div>
                      <h3>单词已加入 SRS 间隔复习</h3>
                      <p>
                        新掌握的单词会在约 1
                        天后安排首次复习。阅读和填空阶段不会加入词库。
                      </p>
                    </div>
                  </div>
                  <div className="mastered-words">
                    {comic?.knowledge.map((k) => (
                      <span key={k.id}>
                        <Check size={15} />
                        {k.word}
                      </span>
                    ))}
                  </div>
                  <div className="button-row">
                    <button
                      className="button primary"
                      onClick={() => navigate("room")}
                    >
                      <Heart />
                      去看看{pet?.name}
                    </button>
                    <button
                      className="button"
                      onClick={() => navigate("review")}
                    >
                      查看复习词卡
                    </button>
                  </div>
                </section>
                <aside>
                  <section className="paper yellow reward-summary">
                    {heroPet}
                    <strong className="pixel-type">
                      +{lesson.earned ?? resultPoints} POINTS!
                    </strong>
                    <h3>每一点努力，都值得被看见。</h3>
                    <div>
                      当前学习积分 <strong>{session?.balance || 0}</strong>
                    </div>
                  </section>
                  <section className="paper goal-summary">
                    <h3>今天也向前了一点</h3>
                    <p className="muted">
                      已掌握 {stats?.mastered || 0}{" "}
                      个单词。伙伴获得成长值，离下一次成长更近一点。
                    </p>
                  </section>
                </aside>
              </div>
            </>
          )}
          {view === "room" && pet && (
            <>
              <Heading
                eyebrow="HOME IS WHERE YOU ARE"
                title={pet.name + "的小房间"}
                description="不赶时间，先坐一会儿。学一点，照顾一点，都是刚刚好。"
                aside={
                  <button
                    className="button"
                    onClick={() => navigate("companions")}
                  >
                    我的伙伴与收藏
                  </button>
                }
              />
              {pet.sleeping && (
                <div className="sleep-banner paper mint">
                  <PixelPet
                    species={pet.species}
                    emotion="sleepy"
                    showEmotion
                  />
                  <div>
                    <h2>欢迎回来，它一直都在。</h2>
                    <p>
                      伙伴正在安心休眠。唤醒后回到
                      Lv.1，所有物品保留，还会送你一份安慰惊喜。
                    </p>
                  </div>
                  <button
                    className="button primary"
                    disabled={busy}
                    onClick={() => interact("wake")}
                  >
                    温柔唤醒
                  </button>
                </div>
              )}
              <div className="room-layout">
                <div>
                  <div
                    className={"room-scene " + (pet.sleeping ? "sleeping" : "")}
                  >
                    <RoomArt />
                    <Badge>▪ {pet.name.toUpperCase()}’S ROOM</Badge>
                    <div className="room-bubble">
                      “
                      {pet.sleeping
                        ? "不着急，我在这里安心休息。"
                        : pet.hunger < 30
                          ? "有一点饿，想吃一口小点心。"
                          : "和你待着，就很开心。"}
                      ”
                    </div>
                    <PixelPet
                      species={pet.species}
                      equipped={pet.equipped}
                      level={pet.level}
                      emotion={companionEmotion(pet)}
                      showEmotion={
                        pet.sleeping ||
                        pet.hunger < 35 ||
                        pet.cleanliness < 45 ||
                        pet.energy < 30 ||
                        pet.mood < 35 ||
                        pet.mood >= 95
                      }
                      className="room-pet"
                    />
                  </div>
                  <div className="care-actions">
                    {[
                      {
                        action: "feed",
                        label: "喂食",
                        level: 1,
                        detail: `点心 ×${owned("carrot") + owned("food")}`,
                        icon: Leaf,
                      },
                      {
                        action: "clean",
                        label: "洗澡",
                        level: 2,
                        detail: "Lv.2 解锁",
                        icon: LockKeyhole,
                      },
                      {
                        action: "pet",
                        label: "摸摸",
                        level: 1,
                        detail: "现在就可以",
                        icon: Heart,
                      },
                      {
                        action: "dress",
                        label: "装扮",
                        level: 3,
                        detail: "Lv.3 解锁",
                        icon: ShoppingBag,
                      },
                      {
                        action: "play",
                        label: "玩耍",
                        level: 4,
                        detail: "Lv.4 解锁",
                        icon: Gift,
                      },
                    ].map((a) => (
                      <div key={a.action}>
                        <button
                          className={
                            "button " + (a.action === "feed" ? "primary" : "")
                          }
                          disabled={busy || pet.sleeping || pet.level < a.level}
                          onClick={() =>
                            a.action === "dress"
                              ? navigate("companions")
                              : interact(a.action)
                          }
                        >
                          {pet.level < a.level ? (
                            <LockKeyhole size={16} />
                          ) : (
                            <a.icon size={16} />
                          )}{" "}
                          {a.label}
                        </button>
                        <p className="muted">
                          {pet.level >= a.level && a.level > 1
                            ? "已解锁"
                            : a.detail}
                        </p>
                      </div>
                    ))}
                  </div>
                  {inventoryPanel}
                </div>
                <aside>
                  <section className="paper pet-status">
                    <div className="section-heading">
                      <h2>{pet.name}</h2>
                      <Badge tone="yellow">
                        Lv.{pet.level} · {pet.sleeping ? "休眠中" : "平静"}
                      </Badge>
                    </div>
                    <Meters pet={pet} experience />
                  </section>
                  <section className="paper mint nanny-card">
                    <h2>忙碌时，让保姆帮忙</h2>
                    <p className="muted">
                      40 学习积分 / 3 天。照顾日常，防止伙伴进入休眠。
                    </p>
                    {pet.nannyActive ? (
                      <Badge tone="mint">
                        照顾中 · 至{" "}
                        {new Date(pet.nannyUntil!).toLocaleDateString("zh-CN")}
                      </Badge>
                    ) : (
                      <button
                        className="button"
                        disabled={busy || pet.sleeping}
                        onClick={() =>
                          buy(pet.shop.find((i) => i.id === "nanny"))
                        }
                      >
                        去请保姆
                      </button>
                    )}
                  </section>
                  <section className="paper yellow absence-note">
                    <h3>如果要离开几天，也没关系</h3>
                    <p className="muted">
                      离开 1 天会饿、会脏，2 天有点想你。第 3
                      天进入安心休眠，不会消失。保姆会延后休眠。
                    </p>
                  </section>
                </aside>
              </div>
              <p className="footnote">
                <Heart className="orange-text" size={20} />
                回来时可以温柔地重新开始。所有收藏都会保留，它一直都在，不用自责。
              </p>
            </>
          )}
          {view === "companions" && pet && (
            <>
              <Heading
                eyebrow={
                  pet.adopted
                    ? "EVERY FRIEND HAS A LITTLE WORLD"
                    : "NICE TO MEET YOU, HUMAN"
                }
                title={
                  pet.adopted ? "我的伙伴与小小收藏" : "选一位，陪你慢慢长大。"
                }
                description="五种性格，一样认真地陪伴。换一位伙伴，也不会丢掉已经收藏的回忆。"
                aside={
                  <Badge tone="yellow">
                    当前陪伴 · {pet.name} Lv.{pet.level}
                  </Badge>
                }
              />
              <div className="friends-grid">
                {friends.map((f) => (
                  <button
                    key={f.id}
                    className={
                      "paper friend-card " +
                      (selectedFriend === f.id ? "selected" : "")
                    }
                    aria-pressed={selectedFriend === f.id}
                    aria-label={"选择" + f.label}
                    onClick={() => {
                      setSelectedFriend(f.id);
                      if (!pet.adopted)
                        setFriendName(f.id === "capybara" ? "慢慢" : f.label);
                    }}
                  >
                    <div className="section-heading">
                      <span className="pixel-type muted">{f.en}</span>
                      <span className="selection-square" />
                    </div>
                    <div className="friend-portrait">
                      <PixelPet
                        species={f.id}
                        level={f.id === pet.species ? pet.level : 1}
                        emotion="neutral"
                        equipped={f.id === pet.species ? pet.equipped : []}
                      />
                    </div>
                    <h2>
                      {f.label}
                      {f.id === pet.species && pet.adopted
                        ? " · " + pet.name
                        : ""}
                    </h2>
                    <p>{f.role}</p>
                    <p className="muted">“{f.quote}”</p>
                    <Badge>{f.personality}</Badge>
                    {pet.adopted && (
                      <div className="friend-collection">
                        <PixelItem
                          kind={
                            f.item === "mint-scarf"
                              ? "scarf"
                              : f.item === "flower"
                                ? "flower"
                                : f.item === "carrot-clip"
                                  ? "carrot"
                                  : "bow"
                          }
                        />
                        <div>
                          <strong>{f.itemName}</strong>
                          <p className="muted">
                            {owned(f.item)
                              ? "已收藏 · Lv.3 穿戴"
                              : "专属图鉴 · 未收藏"}
                          </p>
                        </div>
                      </div>
                    )}
                  </button>
                ))}
              </div>
              <section className="adoption-banner">
                <div>
                  <p className="pixel-type">YOUR NEW FRIEND</p>
                  <h2>
                    {friends.find((f) => f.id === selectedFriend)?.label} ·{" "}
                    {friendName || "新朋友"}
                  </h2>
                  <p className="muted">
                    它不催促你，只陪你把每一点进步变成日常。
                  </p>
                </div>
                <label>
                  给伙伴起个名字
                  <input
                    maxLength={16}
                    value={friendName}
                    aria-label="伙伴名字"
                    onChange={(e) => setFriendName(e.target.value)}
                  />
                  <span className="muted">
                    以后可以改名，亲密关系从这一声开始。
                  </span>
                </label>
                <button
                  className="button primary"
                  disabled={busy || !friendName.trim() || pet.sleeping}
                  onClick={() =>
                    task(async () => {
                      await api("companion/adopt", {
                        species: selectedFriend,
                        name: friendName,
                      });
                      await refresh();
                      setToast("就决定是你了。一起慢慢长大！");
                      setView("room");
                    })
                  }
                >
                  <Heart />
                  就决定是你了
                </button>
              </section>
              {pet.adopted ? (
                <>
                  {inventoryPanel}
                  <section className="paper emotions">
                    <div className="section-heading">
                      <h2>看懂{pet.name}的小心情</h2>
                      <span className="muted">情绪预览 · 认真相伴</span>
                    </div>
                    <div className="emotion-grid">
                      {[
                        ["happy", "开心", "HAPPY", "照顾得刚刚好"],
                        ["hungry", "饿了", "HUNGRY", "想吃一点点心"],
                        ["sleepy", "困了", "SLEEPY", "需要安静休息"],
                        ["dirty", "脏脏", "DIRTY", "沾了小泥点"],
                        ["sad", "想你", "SAD", "想要你的陪伴"],
                        ["excited", "兴奋", "EXCITED", "期待新的冒险"],
                      ].map((e) => (
                        <div key={e[0]}>
                          <PixelPet
                            species={pet.species}
                            emotion={e[0]}
                            showEmotion
                          />
                          <h3>
                            {e[1]}{" "}
                            <span className="pixel-type muted">{e[2]}</span>
                          </h3>
                          <p className="muted">{e[3]}</p>
                        </div>
                      ))}
                    </div>
                  </section>
                  <div className="companions-bottom">
                    <section className="paper waiting">
                      <h2>如果暂时没来，我们会这样等待</h2>
                      {[
                        ["DAY 1", "有点饿，也有点脏", "回来喂喂、洗洗就好。"],
                        [
                          "DAY 2",
                          "开始想你，提前一天提醒",
                          "明天可能要休息啦。忙的话，可以请保姆。",
                        ],
                        [
                          "DAY 3",
                          "在泡泡里安心休眠",
                          "半透明地睡着，不会消失，更不会死亡。",
                        ],
                      ].map((d) => (
                        <div key={d[0]}>
                          <span className="pixel-type orange-text">{d[0]}</span>
                          <div>
                            <strong>{d[1]}</strong>
                            <p className="muted">{d[2]}</p>
                          </div>
                        </div>
                      ))}
                    </section>
                    <section className="paper mint wake-preview">
                      <PixelPet
                        species={pet.species}
                        emotion="sleepy"
                        showEmotion
                      />
                      <div>
                        <Badge>休眠状态预览</Badge>
                        <h2>欢迎回来，它一直都在。</h2>
                        <p className="muted">苏醒与重新开始，不是失去。</p>
                      </div>
                      <p>
                        唤醒后：四项状态归 0、等级回到
                        Lv.1；所有物品和配饰保留，赠送 1 个免费专属收藏。
                      </p>
                      <button
                        className="button"
                        disabled={!pet.sleeping || busy}
                        onClick={() => interact("wake")}
                      >
                        {pet.sleeping ? "温柔唤醒" : "伙伴现在很好"}
                      </button>
                    </section>
                  </div>
                </>
              ) : (
                <div className="companion-promises">
                  {[
                    [
                      "五种性格，同样的陪伴",
                      "每位伙伴都有自己的表情、对白和专属装扮。",
                    ],
                    [
                      "学习，让你们一起成长",
                      "Lv.1 → Lv.5，逐步解锁照顾与探索能力。",
                    ],
                    ["相遇之后，认真相伴", "以后只在「我的伙伴」更换伙伴。"],
                  ].map((p) => (
                    <div key={p[0]}>
                      <Check />
                      <div>
                        <h3>{p[0]}</h3>
                        <p className="muted">{p[1]}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
          {view === "surprises" && pet && (
            <>
              <Heading
                eyebrow="SMALL EFFORTS, LITTLE SURPRISES"
                title="给努力的你，一份小惊喜。"
                description={`刚刚的学习积分，变成了${pet.name}的新收藏。没有付费抽取，只有日常的小奖励。`}
                aside={
                  boxPhase === "open" ? (
                    <Badge tone="mint">已开启 · 已收藏</Badge>
                  ) : (
                    <Badge tone="yellow">只用学习积分</Badge>
                  )
                }
              />
              <div className="surprise-layout">
                <section
                  className={
                    "surprise-stage yellow " +
                    (boxPhase === "shaking" ? "is-shaking" : "")
                  }
                  aria-live="polite"
                >
                  <p className="pixel-type">A LITTLE SOMETHING FOR YOU!</p>
                  {boxPhase === "open" && box ? (
                    <>
                      <PixelItem
                        kind={
                          pet.shop.find((i) => i.id === box.item_id)?.icon ||
                          "gift"
                        }
                        className="surprise-item"
                      />
                      <PixelItem className="opened-box" />
                      <h2>
                        {pet.shop.find((i) => i.id === box.item_id)?.name ||
                          "小小收藏"}{" "}
                        <Badge
                          tone={
                            box.rarity === "传说"
                              ? "yellow"
                              : box.rarity === "史诗"
                                ? "purple"
                                : "mint"
                          }
                        >
                          {box.rarity}
                        </Badge>
                      </h2>
                      <p className="muted">
                        {
                          pet.shop.find((i) => i.id === box.item_id)
                            ?.description
                        }
                      </p>
                    </>
                  ) : (
                    <>
                      <PixelItem className="closed-box" />
                      <h2>
                        {boxPhase === "shaking"
                          ? "惊喜正在打开…"
                          : "一点努力，一份小惊喜。"}
                      </h2>
                      <p className="muted">
                        每次 60 学习积分。物品立即保存，可重复获得。
                      </p>
                      <button
                        className="button primary"
                        disabled={
                          busy ||
                          boxPhase === "shaking" ||
                          pet.balance < 60 ||
                          pet.sleeping
                        }
                        onClick={openSurprise}
                      >
                        <Gift />
                        开启惊喜 · 60 积分
                      </button>
                      {pet.balance < 60 && (
                        <p className="muted">
                          还差 {60 - pet.balance} 积分，去完成一段学习吧。
                        </p>
                      )}
                    </>
                  )}
                </section>
                <aside>
                  <section className="paper surprise-info">
                    <h2>
                      <Check className="mint-text" />
                      {boxPhase === "open"
                        ? "已加入你的收藏"
                        : "每一次，都有收获"}
                    </h2>
                    <p className="muted">
                      获得的物品会保存在小抽屉里。衣服可提前收藏，Lv.3
                      后穿戴。重复物品会叠加数量。
                    </p>
                    <button
                      className="button"
                      onClick={() => navigate("companions")}
                    >
                      查看我的收藏
                    </button>
                  </section>
                  <section className="paper peach box-cost">
                    <h3>每次开启 · 60 学习积分</h3>
                    <p className="muted">
                      当前余额 <strong>{pet.balance}</strong>
                    </p>
                    <p className="muted">积分只来自学习，没有现金购买入口。</p>
                  </section>
                </aside>
              </div>
              <section className="paper box-storyboard">
                <div className="section-heading">
                  <h2>这份惊喜的三个瞬间</h2>
                  <span className="muted">轻轻晃动 → 打开 → 收到</span>
                </div>
                <div>
                  {[
                    ["01 / SHAKE", "盒子轻轻晃动", "gift"],
                    ["02 / OPEN", "盖子轻轻打开", "gift"],
                    ["03 / YOURS", "收藏属于你", "scarf"],
                  ].map((s, i) => (
                    <div key={s[0]}>
                      <PixelItem kind={s[2]} />
                      <div>
                        <p className="pixel-type">{s[0]}</p>
                        <p>{s[1]}</p>
                      </div>
                      {i < 2 && <ArrowRight />}
                    </div>
                  ))}
                </div>
              </section>
              <div className="box-bottom">
                <div className="rarity-list">
                  <span className="muted">收藏稀有度 / 概率</span>
                  {(boxes?.odds || []).map((o: any) => (
                    <Badge
                      key={o.rarity}
                      tone={
                        o.rarity === "传说"
                          ? "yellow"
                          : o.rarity === "史诗"
                            ? "purple"
                            : o.rarity === "稀有"
                              ? "mint"
                              : "neutral"
                      }
                    >
                      {o.rarity} {o.percent}%
                    </Badge>
                  ))}
                </div>
                <button
                  className="button"
                  disabled={
                    busy ||
                    boxPhase === "shaking" ||
                    pet.balance < 60 ||
                    pet.sleeping
                  }
                  onClick={openSurprise}
                >
                  {boxPhase === "open" ? "再开启一盒" : "开启一盒"} · 60 积分
                </button>
              </div>
              {!!boxes?.history?.length && (
                <section className="paper box-history">
                  <h2>我的惊喜记录</h2>
                  {boxes.history.slice(0, 5).map((b: any) => (
                    <div className="history-row" key={b.id}>
                      <PixelItem
                        kind={
                          pet.shop.find((i) => i.id === b.item_id)?.icon ||
                          "gift"
                        }
                      />
                      <strong>
                        {pet.shop.find((i) => i.id === b.item_id)?.name}
                      </strong>
                      <Badge>{b.rarity}</Badge>
                      <span className="muted">
                        {new Date(b.created).toLocaleString("zh-CN")}
                      </span>
                      <span>−{b.cost} 积分</span>
                    </div>
                  ))}
                </section>
              )}
            </>
          )}
          {view === "shop" && pet && (
            <>
              <Heading
                eyebrow="EARNED BY LEARNING, SPENT WITH LOVE"
                title="给伙伴，挑一点喜欢的。"
                description="这里只收学习积分。小小的日常照顾，不需要花钱。"
                aside={
                  <Badge tone="yellow">
                    {pet.name} · Lv.{pet.level}
                  </Badge>
                }
              />
              <div className="shop-toolbar">
                <div className="shop-tabs" role="group" aria-label="商品分类">
                  {["全部", "食物", "衣服", "清洁", "玩具", "保姆"].map((c) => (
                    <button
                      key={c}
                      className={shopFilter === c ? "selected" : ""}
                      aria-pressed={shopFilter === c}
                      onClick={() => setShopFilter(c)}
                    >
                      {c}
                    </button>
                  ))}
                </div>
                <p className="muted">余额 {pet.balance} 积分 · 按等级展示</p>
              </div>
              <div className="shop-grid">
                {pet.shop
                  .filter((i) =>
                    [
                      "carrot",
                      "mint-scarf",
                      "soap",
                      "explorer-hat",
                      "mint-ball",
                      "nanny",
                    ].includes(i.id),
                  )
                  .filter(
                    (i) =>
                      shopFilter === "全部" ||
                      (
                        {
                          food: "食物",
                          outfit: "衣服",
                          clean: "清洁",
                          toy: "玩具",
                          service: "保姆",
                        } as any
                      )[i.kind] === shopFilter,
                  )
                  .map((item) => {
                    const collectible = ["outfit", "toy"].includes(item.kind),
                      isOwned = collectible && owned(item.id) > 0,
                      locked = pet.level < item.level;
                    return (
                      <article
                        className="paper shop-card"
                        key={item.id}
                        data-item={item.id}
                      >
                        <div className="section-heading">
                          <div className="item-art">
                            <PixelItem kind={item.icon} />
                          </div>
                          <Badge
                            tone={
                              isOwned ? "mint" : locked ? "neutral" : "yellow"
                            }
                          >
                            {isOwned
                              ? "已收藏 ×" + owned(item.id)
                              : locked
                                ? `Lv.${item.level} 解锁`
                                : item.kind === "service"
                                  ? pet.nannyActive
                                    ? "照顾中"
                                    : "Lv.1 即可使用"
                                  : "库存 ×" + owned(item.id)}
                          </Badge>
                        </div>
                        <p className="muted item-category">
                          {
                            (
                              {
                                food: "食物",
                                outfit: "衣服",
                                clean: "清洁",
                                toy: "玩具",
                                service: "陪伴服务",
                              } as any
                            )[item.kind]
                          }
                        </p>
                        <h2>{item.name}</h2>
                        <p className="muted item-description">
                          {item.description}
                        </p>
                        <div className="shop-card-bottom">
                          <strong>
                            <Puzzle size={20} fill="currentColor" />
                            {item.price}
                          </strong>
                          <button
                            className={
                              "button " +
                              (item.kind === "service" ? "primary" : "")
                            }
                            disabled={busy || locked || isOwned || pet.sleeping}
                            onClick={() => buy(item)}
                          >
                            {isOwned
                              ? "已收藏"
                              : locked
                                ? `Lv.${item.level} 解锁兑换`
                                : item.kind === "service"
                                  ? "请保姆 · 40 积分"
                                  : `兑换 · ${item.price} 积分`}
                          </button>
                        </div>
                      </article>
                    );
                  })}
              </div>
              <div className="mint shop-note">
                <Heart />
                <div>
                  <h3>要出门几天？保姆会好好照顾它。</h3>
                  <p className="muted">
                    兑换后立即生效，连续照顾 3
                    天，防止休眠。即使没有保姆，伙伴也不会消失，收藏始终为你保留。
                  </p>
                </div>
              </div>
            </>
          )}
          {view === "review" && (
            <>
              <Heading
                eyebrow="A SMALL REVISIT, A STRONGER MEMORY"
                title="再见一次，记得更久。"
                description="先回想含义和用法，再查看答案，诚实选择自己的回忆程度。"
                aside={
                  <Badge tone="yellow">
                    今日到期 · {recall?.due?.length || 0} 个单词
                  </Badge>
                }
              />
              {due ? (
                <div className="review-layout">
                  <div>
                    <section className="paper recall-card">
                      <div className="section-heading">
                        <p className="pixel-type muted">
                          {revealed
                            ? "ANSWER REVEALED"
                            : "TAKE A MOMENT TO REMEMBER"}
                        </p>
                        <Badge>{recall.due.length} 待复习</Badge>
                      </div>
                      <h2>{due.knowledge.word}</h2>
                      <div className="badge-row">
                        <Badge tone="mint">{due.exam}</Badge>
                        <span className="muted">{due.knowledge.ipa}</span>
                        <button
                          className="icon-button"
                          aria-label="朗读单词"
                          onClick={() => speak(due.knowledge.word)}
                        >
                          <Volume2 size={18} />
                        </button>
                      </div>
                      {revealed ? (
                        <>
                          <h3>{due.knowledge.meaning}</h3>
                          <div className="recall-example mint">
                            <p className="muted">来自同一个故事，同一个词</p>
                            <p>{due.knowledge.example}</p>
                          </div>
                          <p>
                            <Badge tone="yellow">常见搭配</Badge>{" "}
                            {due.knowledge.collocations[0]}
                          </p>
                          <p className="footnote">
                            <Check />
                            已完成第 ③ 步独立拼写后入库。
                          </p>
                        </>
                      ) : (
                        <div className="recall-hidden">
                          <p className="muted">
                            还记得这个词的含义吗？试着用它说一句话。
                          </p>
                          <button
                            className="button primary"
                            onClick={() => setRevealed(true)}
                          >
                            查看答案
                          </button>
                        </div>
                      )}
                    </section>
                    {revealed && (
                      <>
                        <h3 className="rating-title">刚才，你想起来了吗？</h3>
                        <div className="rating-grid">
                          {[
                            ["再学一次", "10 分钟后"],
                            ["有点困难", "1 天后"],
                            [
                              "想起来了",
                              `${Math.max(3, due.interval_days * 2)} 天后`,
                            ],
                            [
                              "轻松记住",
                              `${Math.max(7, due.interval_days * 3)} 天后`,
                            ],
                          ].map((r, i) => (
                            <button
                              key={r[0]}
                              disabled={busy}
                              onClick={() =>
                                task(async () => {
                                  setRecall(
                                    await api("recall/rate", {
                                      knowledgeId: due.knowledge_id,
                                      rating: i,
                                      revision: due.revision,
                                    }),
                                  );
                                  setRevealed(false);
                                  await refresh();
                                  setToast("下一次见面的时间已安排。");
                                })
                              }
                            >
                              <strong>{r[0]}</strong>
                              <span>{r[1]}</span>
                            </button>
                          ))}
                        </div>
                        <p className="footnote">
                          选择后安排下一次复习；忘记不是失败，只是再次见面的理由。
                        </p>
                      </>
                    )}
                  </div>
                  <aside>
                    <section className="paper recall-queue">
                      <h2>
                        今日队列 <Badge>剩余 {recall.due.length}</Badge>
                      </h2>
                      {recall.due.map((c: any, i: number) => (
                        <div
                          className={i === 0 ? "current" : ""}
                          key={c.knowledge_id}
                        >
                          <strong>{c.knowledge.word}</strong>
                          <span className="muted">{c.exam}</span>
                        </div>
                      ))}
                    </section>
                    <section className="paper yellow recall-companion">
                      {heroPet}
                      <p>
                        “不需要次次都记得。
                        <br />
                        再来一次，我也陪你。”
                      </p>
                    </section>
                  </aside>
                </div>
              ) : (
                <section className="paper empty-state">
                  <PixelPet species={pet?.species} level={pet?.level} />
                  <h2>
                    {recall?.upcoming?.length
                      ? "今天的复习完成了。"
                      : "你的词库，等着第一个故事。"}
                  </h2>
                  <p className="muted">
                    {recall?.upcoming?.length
                      ? `接下来有 ${recall.upcoming.length} 个词等待再次见面。最近一次：${new Date(recall.upcoming[0].due).toLocaleString("zh-CN")}。`
                      : "完成漫画 → 填空 → 独立拼写，单词就会来到这里。"}
                  </p>
                  <button
                    className="button primary"
                    onClick={() => navigate("topics")}
                  >
                    去探索一个故事
                  </button>
                </section>
              )}
              {!!recall?.upcoming?.length && (
                <section className="paper upcoming">
                  <h2>下一次见面</h2>
                  {recall.upcoming.slice(0, 8).map((c: any) => (
                    <div className="history-row" key={c.knowledge_id}>
                      <strong>{c.knowledge.word}</strong>
                      <Badge tone="mint">{c.exam}</Badge>
                      <span className="muted">
                        {new Date(c.due).toLocaleString("zh-CN")}
                      </span>
                    </div>
                  ))}
                </section>
              )}
            </>
          )}
          {view === "report" && pet && stats && (
            <>
              <Heading
                eyebrow="PROGRESS IS A COLLECTION OF LITTLE DAYS"
                title="你的每一点努力，都在发芽。"
                description={`已经完成 ${stats.lessons.filter((l: any) => l.done).length} 段故事，掌握 ${stats.mastered} 个单词。${pet.name}也在和你一起成长。`}
                aside={<Badge tone="yellow">连续学习 {stats.streak} 天</Badge>}
              />
              <div className="report-stats">
                {["TOEFL", "IELTS"].map((e, i) => (
                  <section
                    className={"paper report-stat " + (i ? "yellow" : "mint")}
                    key={e}
                  >
                    <p className="pixel-type">{e}</p>
                    <strong>
                      {stats.cards.find((c: any) => c.exam === e)?.count || 0}
                      <span> 个词</span>
                    </strong>
                    <p className="muted">已掌握 · {e} 词库</p>
                  </section>
                ))}
                <section className="paper report-stat">
                  <h3>今日目标</h3>
                  <strong>
                    {stats.todayMinutes} / {session.profile.minutes}
                    <span> 分钟</span>
                  </strong>
                  <progress
                    max={session.profile.minutes}
                    value={stats.todayMinutes}
                  />
                  <p className="muted">
                    {stats.todayMinutes >= session.profile.minutes
                      ? "目标已达成，可以安心休息啦。"
                      : "一点一点，就是进步。按完成词数估算学习时长。"}
                  </p>
                </section>
              </div>
              <section className="paper growth">
                <div className="section-heading">
                  <h2>{pet.name}的五个成长时刻</h2>
                  <Badge tone="peach">
                    当前 Lv.{pet.level} · {pet.xp} 成长值
                  </Badge>
                </div>
                <p className="muted">
                  首次掌握一个单词，获得 20 成长值。重复练习不会重复发放。
                </p>
                <div className="growth-grid">
                  {[
                    ["初次相遇", "喂食 · 摸摸", 0],
                    ["干净的小伙伴", "解锁洗澡", 100],
                    ["有自己的风格", "解锁衣服", 250],
                    ["一起去玩吧", "解锁玩具", 450],
                    ["最懂你的朋友", "解锁单词提示", 700],
                  ].map((g, i) => (
                    <div
                      key={i}
                      className={pet.level === i + 1 ? "current" : ""}
                    >
                      <div className="section-heading">
                        <span className="pixel-type">Lv.{i + 1}</span>
                        {pet.level < i + 1 ? (
                          <LockKeyhole size={18} />
                        ) : (
                          <Badge>
                            {pet.level === i + 1 ? "现在" : "已解锁"}
                          </Badge>
                        )}
                      </div>
                      <PixelPet
                        species={pet.species}
                        level={i + 1}
                        emotion="neutral"
                      />
                      <h3>{g[0]}</h3>
                      <p>{g[1]}</p>
                      <small className="muted">{g[2]} 成长值</small>
                    </div>
                  ))}
                </div>
              </section>
              <div className="report-bottom">
                <section className="paper study-history">
                  <h2>最近的学习足迹</h2>
                  {stats.lessons.length ? (
                    stats.lessons.slice(0, 6).map((l: any) => (
                      <button
                        className="history-row"
                        key={l.id}
                        onClick={() => loadHistory(l.id)}
                      >
                        <span className="muted">
                          {new Date(l.created).toLocaleDateString("zh-CN", {
                            month: "2-digit",
                            day: "2-digit",
                          })}
                        </span>
                        <strong>{l.title}</strong>
                        <Badge tone={l.done ? "mint" : "neutral"}>
                          {l.done ? "已完成" : "继续学习"}
                        </Badge>
                      </button>
                    ))
                  ) : (
                    <p className="muted">第一个故事，从今天开始。</p>
                  )}
                </section>
                <section className="paper weekly">
                  <div className="section-heading">
                    <h2>这一周的小坚持</h2>
                    <span className="muted">单位：分钟</span>
                  </div>
                  <div
                    className="weekly-chart"
                    role="img"
                    aria-label="最近七天学习时间"
                  >
                    {Array.from({ length: 7 }, (_, i) => {
                      const d = new Date();
                      d.setUTCDate(d.getUTCDate() - 6 + i);
                      const date = d.toISOString().slice(0, 10);
                      const minutes =
                        stats.activity.find((a: any) => a.day === date)
                          ?.minutes || 0;
                      const max = Math.max(
                        10,
                        ...stats.activity
                          .slice(0, 7)
                          .map((a: any) => a.minutes),
                      );
                      return (
                        <div key={date}>
                          <span className="muted">{minutes || ""}</span>
                          <div
                            className={"chart-bar " + (i === 6 ? "today" : "")}
                            style={{
                              height: Math.max(3, (minutes / max) * 120),
                            }}
                          />
                          <span>{"日一二三四五六"[d.getUTCDay()]}</span>
                        </div>
                      );
                    })}
                  </div>
                  <p className="muted">
                    不必追求满格。为自己留一点空间，也是一种坚持。
                  </p>
                </section>
              </div>
            </>
          )}
          {view === "settings" && (
            <>
              <Heading
                eyebrow="YOUR OWN LITTLE PACE"
                title="按自己的节奏，慢慢来。"
                description="昵称与每日目标会保存到你的学习档案。"
              />
              <section className="paper settings-form">
                <label>
                  你的昵称
                  <input
                    aria-label="昵称"
                    value={nickname}
                    maxLength={16}
                    onChange={(e) => setNickname(e.target.value)}
                  />
                </label>
                <label>
                  每日学习目标（分钟）
                  <input
                    aria-label="每日学习目标"
                    type="number"
                    min={5}
                    max={180}
                    value={goal}
                    onChange={(e) => setGoal(Number(e.target.value))}
                  />
                </label>
                <button
                  className="button primary"
                  disabled={busy || !nickname.trim()}
                  onClick={() =>
                    task(async () => {
                      await api("profile", {
                        ...session.profile,
                        nickname,
                        minutes: goal,
                      });
                      await refresh();
                      setToast("学习偏好已保存。");
                    })
                  }
                >
                  <Check />
                  保存设置
                </button>
                <p className="muted">
                  当前为匿名访客模式。学习记录保存在此浏览器的会话与服务器中；清除
                  Cookie 后无法找回原访客记录。
                </p>
              </section>
            </>
          )}
          {view === "help" && (
            <>
              <Heading
                eyebrow="A LITTLE GUIDE, ALWAYS HERE"
                title="不着急，我们一步步来。"
                description="学习和陪伴，都可以按自己的节奏。"
              />
              <section className="paper help-content">
                <h2>怎样开始学习？</h2>
                <p>
                  在「主题学习」选择考试与故事。阅读漫画、完成语境填空，再不看选项写出单词。只有独立拼写成功才加入间隔复习。
                </p>
                <h2>积分从哪里来？</h2>
                <p>
                  每个新掌握的单词最多奖励 20 积分，每日最多 200
                  积分。可以兑换照顾物品或开启 60
                  积分的惊喜盲盒。没有现金购买入口。
                </p>
                <h2>盲盒会得到什么？</h2>
                <p>
                  普通 65%、稀有 25%、史诗 8%、传说
                  2%。每次一定获得物品，重复物品会叠加。开启、扣分与收藏在服务器上一次完成。
                </p>
                <h2>忙几天，伙伴会怎样？</h2>
                <p>
                  离开后状态逐日下降，第三天安心休眠。它不会消失；温柔唤醒后回到
                  Lv.1，收藏都保留。保姆可以照顾三天。
                </p>
                <h2>这里的故事是真实 AI 生成的吗？</h2>
                <p>
                  默认使用免费本地主题生成与示意插画。配置服务器端 LLM 和图片
                  Provider 后，才能使用远程 AI
                  创作。主题词预览不等于完整官方考试词库。
                </p>
                <h2>学习时长怎样计算？</h2>
                <p>
                  每个完成的单词计约 2
                  分钟，每次复习计约半分钟，用于展示每日目标，属于估算值。
                </p>
                <button
                  className="button primary"
                  onClick={() => navigate("topics")}
                >
                  开始今日的小冒险
                  <ArrowRight />
                </button>
              </section>
            </>
          )}
          <footer>
            <span className="pixel-type">COMICLINGO · GROW TOGETHER</span>
            <span>只用学习积分，奖励每一点努力。</span>
          </footer>
        </main>
      </div>
      {toast && (
        <div className="toast" role="status">
          <Check size={18} />
          {toast}
        </div>
      )}
    </div>
  );
}
