"use client";

import { useState, useEffect } from "react";
import { comics } from "@/lib/topic-comics";
import TopicShelf from "../components/TopicShelf";

export default function TopicsPreview() {
  const [exam, setExam] = useState("TOEFL");
  const [initialPage, setPage] = useState(0);
  useEffect(() => {
    const comic = comics.find(c => c.slug === location.hash.slice(1));
    if (comic) {
      setExam(comic.exam);
      setPage(Math.floor((comic.index % 8) / 3));
    }
  }, []);
  return (
    <main style={{ maxWidth: 1150, margin: "auto", padding: "3vw" }}>
      <header style={{ borderBottom: "1px solid var(--line)", paddingBottom: 18, marginBottom: 32 }}>
        <a href="/" style={{ color: "#b64a08", fontWeight: 700 }}>▮▮ ComicLingo</a>
        {"　 /　主题学习"}
      </header>
      <small>PICK YOUR NEXT CHAPTER</small>
      <h1 style={{ fontSize: 32, fontWeight: 700 }}>今天，去哪里冒险？</h1>
      <p style={{ marginBottom: 26 }}>先选考试词库，再点击一张封面，开始读漫画。</p>
      <TopicShelf key={exam+initialPage} initialPage={initialPage} exam={exam} changeExam={value=>{setPage(0);setExam(value)}} />
    </main>
  );
}
