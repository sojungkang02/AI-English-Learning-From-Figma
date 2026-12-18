import { useState } from "react";
export type Settings = {
  category: string;
  rank: string;
  count: number;
  idea: string;
  exam: string;
};
export default function Creator({
  progress, read, exam,
  busy,
  back,
  submit,
}: {
  exam: string;
  progress:number|null;
  read:()=>void;
  busy: boolean;
  back: () => void;
  submit: (values: Settings) => void;
}) {
  const [values, set] = useState([exam, "环境", "中高级", "5 个单词"]);
  const [text, write] = useState("");
  const options = [
    ["IELTS", "TOEFL"],
    ["教育", "环境", "科学与技术", "文化", "自由主题"],
    ["初级", "中级", "中高级", "高级"],
    ["3 个单词", "5 个单词", "8 个单词"],
  ];
  return (
    <section className="creator">
      <button onClick={back}>← 返回主题学习</button>
      <div className="page-heading">
        <div>
          <p className="eyebrow">CREATE YOUR OWN COMIC</p>
          <h1>创作你的学习漫画</h1>
          <p>选好学习目标，写下想学的主题，把新单词放进你自己的故事里。</p>
        </div>
      </div>
      <form
        className="paper"
        onSubmit={(e) => {
          e.preventDefault();
          if (busy || progress !== null) return;
          submit({
            exam: values[0],
            category: values[1],
            rank: values[2],
            count: parseInt(values[3]),
            idea: text.trim(),
          });
        }}
      >
        <div className="clue">
          <b>从一个你感兴趣的问题开始</b>
          <p>例如：城市为什么比郊区更热？主题越具体，故事越贴近你的兴趣。</p>
        </div>
        {options.map((row, i) => (
          <fieldset key={i} disabled={progress !== null}>
            <legend>
              {["学习目标", "主题类别", "英语水平", "目标词汇数量"][i]}
            </legend>
            {row.map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={values[i] === value}
                onClick={() => set(values.map((v, k) => (k === i ? value : v)))}
              >
                {value}
              </button>
            ))}
            {i === 2 && (
              <label>
                你想学什么？
                <textarea
                  value={text}
                  onChange={(e) => write(e.target.value)}
                  required
                  maxLength={950}
                  placeholder="例如：气候变化与可再生能源"
                />
              </label>
            )}
          </fieldset>
        ))}
        <p>本地模式会匹配最接近的故事主题。</p>
        {progress === null ? <button className="button primary" disabled={busy || !text.trim()}>
          ➜　生成我的漫画
        </button> : <button type="button" className="cat-progress" disabled={progress < 100} onClick={read}>
          <span className="cat-fill" style={{width:progress+"%"}}/>
          <span className="cat-caption">{progress===100?"生成好了，开始阅读 →":progress<45?"AI 正在写故事…":"AI 正在绘制漫画…"} <small>{progress}%</small></span>
          <span className="cat-track"><span className="cat-runner" style={{left:progress+"%"}}>
            <img alt="" src="/artwork/themes/cat-1-happy.png"/><i aria-hidden="true"/>
          </span></span>
        </button>}
      </form>
    </section>
  );
}
