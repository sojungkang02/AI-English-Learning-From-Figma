import { PixelPet } from "./PixelArt";
import { useState } from "react";
import { BookOpen, Medal, Shirt, Gift } from "lucide-react";
type Attendance = {
  days: string[];
  today: string;
  title: boolean;
  shelf: boolean;
  outfit: number;
};
const rewards = [
  [3, "故事新芽", "解锁称号，可以佩戴在学习空间。", Medal],
  [15, "伙伴的新装", "任选一套，等待漫画时穿着。", Shirt],
  [45, "故事小书架", "给小伙伴的房间添一件家具。", BookOpen],
  [100, "伙伴实体公仔", "兑换开放后领取。", Gift],
] as const;
export function Checkin({
  data,
  pet,
  act,
  busy,
}: {
  data: Attendance;
  pet: { species: string; level: number };
  act: (action: string) => void;
  busy: boolean;
}) {
  const [preview, setPreview] = useState(0);
  const today = new Date(data.today + "T00:00:00Z");
  const monday = +today - ((today.getUTCDay() + 6) % 7) * 86400000;
  const days = data.days.length,
    done = data.days.includes(data.today);
  const next = rewards.find(([threshold]) => threshold > days);
  return (
    <div className="attendance">
      <div className="page-heading">
        <div>
          <p className="eyebrow">GROW A LITTLE EVERY DAY</p>
          <h1>和小伙伴一起打卡。</h1>
          <p>每天学一点，慢慢攒下和伙伴一起成长的回忆。</p>
        </div>
      </div>
      <div className="week">
        <div className="paper mint">
          <PixelPet species={pet.species} level={pet.level} />
          <h2>累计打卡 {days} 天</h2>
          <button
            disabled={done || busy}
            onClick={() => act("stamp")}
            className="button primary"
          >
            {done ? "✓ 今日已打卡" : "今日打卡 →"}
          </button>
        </div>
        <div className="paper">
          <h2>本周打卡</h2>
          <div className="weekdays">
            {Array.from("一二三四五六日", (day, i) => {
              const date = new Date(monday + 86400000 * i)
                .toISOString()
                .slice(0, 10);
              const checked = data.days.includes(date);
              return (
                <span key={date} className={checked ? "mint" : ""}>
                  {day}
                  <br />
                  {checked ? "✓" : Number(date.slice(-2))}
                </span>
              );
            })}
          </div>
          每天可打卡一次，累计天数会保留。
        </div>
      </div>
      <h2>打卡奖励</h2>
      <p>
        {next
          ? `再打卡 ${next[0] - days} 天，解锁「${next[1]}」。`
          : "全部里程碑已达成！"}
      </p>
      <div className="rewards">
        {rewards.map(([n, label, description, Icon]) => (
          <div key={n} className="paper">
            <b>{n} 天</b>
            <Icon size={42} />
            <h3>{label}</h3>
            <p>{description}</p>
            {days < n ? (
              <small>还差 {n - days} 天</small>
            ) : n === 3 ? (
              <button
                className="button"
                disabled={busy}
                onClick={() => act("title")}
              >
                {data.title ? "摘下称号" : "领取称号"}
              </button>
            ) : n === 15 ? (
              data.outfit ? (
                <b>已领取</b>
              ) : (
                <>
                  {[2, 3].map((i) => (
                    <button
                      className="button"
                      key={i}
                      disabled={busy}
                      onClick={() => act("outfit" + i)}
                    >
                      {i === 2 ? "海风装" : "樱花装"}
                    </button>
                  ))}
                </>
              )
            ) : n === 45 ? (
              <button
                className="button"
                disabled={busy}
                onClick={() => act("shelf")}
              >
                {data.shelf ? "收起书架" : "摆放书架"}
              </button>
            ) : (
              <b>已获得资格 · 暂未开放</b>
            )}
            {n >= 45 && (
              <button
                className="button"
                onClick={() => setPreview(preview === n ? 0 : n)}
              >
                {preview === n
                  ? "关闭预览"
                  : n === 45
                    ? "预览书架"
                    : "预览公仔"}
              </button>
            )}
            {preview === n &&
              (n === 45 ? (
                <div className="books">📚</div>
              ) : (
                <PixelPet species={pet.species} level={pet.level} />
              ))}
          </div>
        ))}
      </div>
    </div>
  );
}
