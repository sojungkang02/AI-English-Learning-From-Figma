"use client";

import { useState, useEffect } from "react";
import { comics } from "@/lib/topic-comics";
import TopicShelf from "../components/TopicShelf";

export default function TopicsPreview() {
  const [exam, setExam] = useState("TOEFL");
  const [initialPage, setPage] = useState(0);
  useEffect(() => {
    const comic = comics.find((c) => c.slug === location.hash.slice(1));
    if (comic) {
      setExam(comic.exam);
      setPage(Math.floor((comic.index % 8) / 3));
    }
  }, []);
  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">PICK YOUR NEXT CHAPTER</p>
          <h1>今天，去哪里冒险？</h1>
          <p className="subtitle">
            先选考试词库，再找一个你感兴趣的故事。每个单词，都有自己的语境。
          </p>
        </div>
      </div>
      <TopicShelf
        key={exam + initialPage}
        initialPage={initialPage}
        exam={exam}
        changeExam={(value) => {
          setPage(0);
          setExam(value);
        }}
      />
    </>
  );
}
