"use client";

import { useEffect, useState } from "react";
import { Pause, Play } from "lucide-react";
import { PixelPet } from "./PixelArt";

const emotions = [
  { id: "happy", label: "开心", english: "HAPPY", description: "照顾得刚刚好" },
  {
    id: "hungry",
    label: "饿了",
    english: "HUNGRY",
    description: "想吃一点点心",
  },
  {
    id: "sleepy",
    label: "困了",
    english: "SLEEPY",
    description: "需要安静休息",
  },
  { id: "dirty", label: "脏脏", english: "DIRTY", description: "沾了小泥点" },
  { id: "sad", label: "想你", english: "SAD", description: "想要你的陪伴" },
  {
    id: "excited",
    label: "兴奋",
    english: "EXCITED",
    description: "期待新的冒险",
  },
];

export function EmotionPreview({
  species,
  level,
  name,
}: {
  species: string;
  level: number;
  name: string;
}) {
  const [playback, setPlayback] = useState<{ active: string[]; run: number }>({
    active: [],
    run: 0,
  });
  const playing = playback.active.length > 0;
  useEffect(() => {
    if (!playback.active.length) return;
    const timer = setTimeout(
      () => setPlayback((current) => ({ ...current, active: [] })),
      3600,
    );
    return () => clearTimeout(timer);
  }, [playback]);
  function play(active: string[]) {
    setPlayback((current) => ({ active, run: current.run + 1 }));
  }

  return (
    <section className="paper emotions">
      <div className="section-heading">
        <h2>看懂{name}的小心情</h2>
        <div className="emotion-preview-controls">
          <button
            type="button"
            className="emotion-preview-toggle"
            aria-label={playing ? "暂停情绪预览" : "播放全部情绪预览"}
            aria-pressed={playing}
            onClick={() =>
              playing
                ? setPlayback((current) => ({ ...current, active: [] }))
                : play(emotions.map((e) => e.id))
            }
          >
            {playing ? <Pause size={14} /> : <Play size={14} />}{" "}
            {playing ? "暂停预览" : "情绪预览"}
          </button>
          <span className="muted">认真相伴</span>
        </div>
      </div>
      <div
        className="emotion-grid"
        role="group"
        aria-label="动物情绪预览"
        data-preview-run={playback.run}
      >
        {emotions.map((emotion) => (
          <button
            type="button"
            key={emotion.id}
            className={`emotion-card ${playback.active.includes(emotion.id) ? "is-playing" : ""}`}
            aria-label={emotion.label + "情绪预览"}
            aria-pressed={playback.active.includes(emotion.id)}
            onClick={() => play([emotion.id])}
          >
            <PixelPet
              key={`${emotion.id}-${playback.run}`}
              species={species}
              level={level}
              emotion={emotion.id}
              showEmotion
            />
            <span className="emotion-title">
              <strong>{emotion.label}</strong>{" "}
              <span className="pixel-type muted">{emotion.english}</span>
            </span>
            <span className="emotion-description muted">
              {emotion.description}
            </span>
          </button>
        ))}
      </div>
      <span className="sr-only" role="status">
        {playing
          ? "正在播放情绪预览。再次点击动物可以重播。"
          : "点击情绪预览或一位动物，看看它的小动作。"}
      </span>
    </section>
  );
}
