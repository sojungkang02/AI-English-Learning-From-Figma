"use client";
import {
  BookOpen,
  House,
  Grid2X2,
  Heart,
  Gift,
  ShoppingBag,
  Puzzle,
  Leaf,
  Menu,
} from "lucide-react";
export const navigation = [
  { id: "home", name: "今日探索", icon: House },
  { id: "topics", name: "主题学习", icon: BookOpen },
  { id: "checkin", name: "每日打卡", icon: Puzzle },
  { id: "review", name: "单词复习", icon: Grid2X2 },
  { id: "room", name: "宠物房间", icon: Heart },
  { id: "surprises", name: "惊喜盲盒", icon: Gift },
  { id: "shop", name: "积分商店", icon: ShoppingBag },
  { id: "report", name: "学习进度", icon: Puzzle },
  { id: "companions", name: "我的伙伴", icon: Leaf },
] as const;

type Destination = (typeof navigation)[number]["id"] | "help" | "settings";
export function AppFrame({
  active,
  view,
  session,
  mobile,
  setMobile,
  navigate,
  busy,
  children,
  trail,
}: {
  active: string;
  view: string;
  session?: {
    nickname?: string;
    balance?: number;
    attendance?: { title: boolean };
  } | null;
  mobile: boolean;
  setMobile: (show: boolean) => void;
  navigate: (id: Destination) => void;
  busy?: boolean;
  children: React.ReactNode;
  trail?: string;
}) {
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
              onClick={() => navigate(n.id)}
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
              {trail ||
                navigation.find((n) => n.id === active)?.name ||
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
              <span>
                {session?.attendance?.title ? "故事新芽 · " : ""}
                {session?.nickname || "小林同学"}
              </span>
            </button>
          </div>
        </header>
        <main id="main-content" className="content" aria-busy={busy}>
          {children}
          <footer>
            <span className="pixel-type">COMICLINGO · GROW TOGETHER</span>
            <span>只用学习积分，奖励每一点努力。</span>
          </footer>
        </main>
      </div>
    </div>
  );
}
