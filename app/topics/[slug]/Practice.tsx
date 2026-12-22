"use client";
import { previewPractice } from "@/lib/preview-practice";
import { usePractice } from "../usePractice";
import { useState, useRef, useEffect } from "react";
import { PencilLine } from "lucide-react";
import type { comics } from "@/lib/topic-comics";
import ielts from "@/lib/ielts.json";
import toefl from "@/lib/toefl.json";

const panels = [
  [1, 1, 2, 3, 4, 5, 6, 6, 6, 6],
  [1, 2, 2, 3, 3, 4, 4, 5, 5, 6],
  [1, 2, 3, 4, 5, 5, 6, 6, 6, 6],
  [1, 1, 2, 2, 3, 3, 4, 4, 5, 6],
  [1, 2, 2, 3, 4, 5, 5, 5, 6, 6],
  [2, 2, 2, 2, 4, 4, 4, 5, 6],
  [1, 2, 3, 3, 3, 4, 4, 5, 5, 6],
  [1, 2, 2, 3, 3, 4, 4, 5, 5, 6],
  [1, 2, 3, 4, 5, 6],
  [1, 2, 4, 6],
  [2, 3, 4, 5, 6],
  [2, 3, 3, 4, 5, 6],
  [1, 1, 2, 2, 3, 4, 4, 5, 6, 6],
  [1, 1, 2, 2, 2, 2, 3, 4, 4, 5],
  [1, 2, 3, 3, 4, 4, 5, 6, 6, 6],
  [1, 2, 3, 4, 4, 5, 6, 6],
];
const steps = ["①　认词义", "②　语境填空", "③　选择搭配", "④　独立用词"];
const titles = [
  "这个词是什么意思？",
  "这句话，少了哪个词？",
  "哪个搭配更自然？",
  "用自己的话写一句。",
  "又学会了一个新词。",
];

export default function Reader({ comic }: { comic: (typeof comics)[number] }) {
  const { index, title, exam, category, english, slug } = comic;
  const practicing = usePractice();
  useEffect(() => {
    window.scrollTo(0, 0);
    if (practicing)
      document.getElementById("practice")?.focus({ preventScroll: true });
  }, [practicing]);
  const base = index < 8 ? toefl[index] : ielts[index - 8];
  const [wordIndex, setWordIndex] = useState(0);
  const multiword = index < 4 || (index >= 8 && index < 12);
  const lesson = multiword ? previewPractice(base, wordIndex) : base;
  const hasNext = multiword && wordIndex + 1 < base.vocab.length;
  const [step, setStep] = useState(0);
  const [sentence, setSentence] = useState("");
  const [error, setError] = useState("");
  const [frame, setFrame] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const src = `/artwork/lessons/comic-${index}.jpg`;
  const target = lesson.target;
  const question = lesson.questions[step];
  const back = "/topics#" + slug;
  const panelFor = (i: number) => panels[index]?.[i] || 1;
  function zoom(n: number) {
    setFrame(n);
    dialog.current?.showModal();
  }
  function next(correct: boolean) {
    if (!correct) {
      setError(
        step === 3
          ? "请用目标词写一个完整的英文句子。"
          : "再想想，回到漫画里找找线索。",
      );
      return;
    }
    setError("");
    setStep(step + 1);
  }
  function start() {
    setStep(0);
    setError("");
    setSentence("");
  }
  function strip(n: number) {
    return (
      <div
        className="panel-detail"
        style={{
          aspectRatio: index < 4 ? "1.14" : index < 8 ? "1.65" : "1.52",
        }}
      >
        <img
          src={src}
          alt={"原漫画第 " + n + " 格"}
          style={{
            left: n % 2 ? "0%" : "-100%",
            top: -((index < 4 ? 24 : 34) + Math.floor((n - 1) / 2) * 100) + "%",
          }}
        />
      </div>
    );
  }
  return (
    <article
      aria-label={(practicing ? "四步练习 · " : "漫画阅读 · ") + title}
      className="lesson"
    >
      {!practicing ? (
        <div id="reading">
          <div className="page-heading">
            <div>
              <p className="eyebrow">{exam} / READ THE COMIC</p>
              <h1>{title}</h1>
              <p className="subtitle">
                {english}　·　{category}
              </p>
            </div>
            <a href={back}>← 返回主题学习</a>
          </div>
          <section className="paper mint study-intro">
            <div>
              <h2>四步学单词</h2>
              <p>
                {index < 4
                  ? "读完这篇漫画，用四步练熟本篇目标词。"
                  : "先在漫画里找黄标词，再练习理解和运用。"}
              </p>
            </div>
            <a className="button primary" href="#practice" aria-label="练习">
              <PencilLine size={16} />
              开始四步练习 →
            </a>
            <div className="steps">
              {steps.map((label) => (
                <span key={label}>{label}</span>
              ))}
            </div>
          </section>
          <div className="read-columns">
            <section className="paper comic-sheet">
              <b>原版漫画</b>
              <button onClick={() => zoom(0)}>
                <img src={src} alt={title + " · 原版漫画"} />
              </button>
            </section>
            <aside className="paper terms">
              <h2>{index < 4 ? "单词预习" : "原漫画黄标词"}</h2>
              <p>{lesson.vocab.length} 个目标词 · 点词条看对应画格</p>
              {lesson.vocab.map(([word, meaning], i) => (
                <button key={word} onClick={() => zoom(panelFor(i))}>
                  <b>{word}</b>
                  <span>{meaning}</span>↗
                </button>
              ))}
              {index === 15 && (
                <p>
                  史实校注：贝克勒尔发现自发放射性。居里夫人死于再生障碍性贫血。
                </p>
              )}
            </aside>
          </div>
        </div>
      ) : (
        <section id="practice" tabIndex={-1}>
          <p className="eyebrow">{exam} / WORD PRACTICE</p>
          <h2>{titles[step]}</h2>
          <>
            <p>
              {title} · {multiword && `目标词 ${wordIndex + 1}/${base.vocab.length} · `}{" "}
              {step === 4 ? "四步练习完成" : "看画格里的对白，练习理解和运用。"}
            </p>
            <div className="steps">
              {steps.map((label, i) => (
                <span
                  key={label}
                  aria-current={step === i ? "step" : undefined}
                >
                  {label}
                </span>
              ))}
            </div>
            <div className="read-columns quiz-columns">
              <div className="paper quiz-card">
                {question ? (
                  <>
                    <b>{steps[step]} · 单选</b>
                    <div className="clue">
                      {step === 0 && <strong>{lesson.context}</strong>}
                      <p>{lesson.hint}</p>
                    </div>
                    <h3>{question.prompt}</h3>
                    <div className="choices">
                      {question.choices.map((choice, i) => (
                        <button
                          key={choice}
                          onClick={() => next(i === question.correct)}
                        >
                          {"ABC"[i]}　{choice}
                        </button>
                      ))}
                    </div>
                    <p className="muted">选一个答案，正确后进入下一步。</p>
                  </>
                ) : step === 3 ? (
                  <>
                    <h3>{lesson.write}</h3>
                    <textarea
                      maxLength={500}
                      aria-label="独立用词"
                      value={sentence}
                      onChange={(e) => setSentence(e.target.value)}
                      placeholder={`用 ${target} 写一个英文句子…`}
                    />
                    <button
                      className="button"
                      onClick={() => setSentence(lesson.example)}
                    >
                      填入示例句
                    </button>
                    <button
                      className="button primary"
                      onClick={() =>
                        next(
                          sentence.trim().split(/\s+/).length >= 4 &&
                            (
                              " " +
                              sentence
                                .toLowerCase()
                                .replace(/[^a-z -]/g, " ")
                                .replace(/\s+/g, " ") +
                              " "
                            ).includes(" " + target.toLowerCase() + " "),
                        )
                      }
                    >
                      确认答案 →
                    </button>
                    <p className="muted">本地练习仅检查目标词和句子长度。</p>
                  </>
                ) : (
                  <>
                    <h3>四步已完成 · {target}</h3>
                    <p className="clue">{sentence}</p>
                    <button className="button" onClick={start}>
                      重新练习
                    </button>
                    {hasNext ? (
                      <button className="button primary" onClick={() => { setWordIndex(wordIndex + 1); start(); }}>练习下一个词 →</button>
                    ) : <a className="button primary" href={back}>
                      继续选{exam === "IELTS" ? "雅思" : "托福"}主题 →
                    </a>}
                  </>
                )}
                <p role="status">{error}</p>
              </div>
              <aside className="paper terms">
                <button
                  onClick={() =>
                    zoom(
                      panelFor(lesson.vocab.findIndex(([w]) => w === target)),
                    )
                  }
                >
                  原漫画分镜　放大 ↗
                </button>
                {strip(panelFor(lesson.vocab.findIndex(([w]) => w === target)))}
                <h3>{target}</h3>
                <p>{lesson.ipa}</p>
                {step > 0 && (
                  <p>{lesson.vocab.find(([w]) => w === target)?.[1]}</p>
                )}
                <a href="#reading">← 回到漫画</a>
              </aside>
            </div>
          </>
        </section>
      )}
      <dialog ref={dialog} className="zoom-comic">
        <button className="button" onClick={() => dialog.current?.close()}>
          关闭 ×
        </button>
        {frame ? strip(frame) : <img src={src} alt={title} />}
      </dialog>
    </article>
  );
}
