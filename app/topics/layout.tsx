"use client";
import { usePractice } from "./usePractice";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { AppFrame } from "../components/AppFrame";
import { comics } from "@/lib/topic-comics";

export default function Layout({ children }: { children: React.ReactNode }) {
  const [mobile, setMobile] = useState(false);
  const [session, setSession] = useState(null);
  const practicing = usePractice();
  const pathname = usePathname();
  const comic = comics.find((c) => "/topics/" + c.slug === pathname);
  useEffect(() => {
    fetch("/api/adventure/session")
      .then((r) => r.json())
      .then(setSession)
      .catch(() => {});
  }, []);
  return (
    <AppFrame
      active="topics"
      view="topics"
      session={session}
      mobile={mobile}
      setMobile={setMobile}
      trail={
        comic
          ? (comic.exam === "IELTS" ? "雅思" : "托福") +
            (practicing ? " / 四步练习" : " / 漫画阅读")
          : "主题学习"
      }
      navigate={(id) =>
        location.assign(id === "topics" ? "/topics" : "/#" + id)
      }
    >
      {children}
    </AppFrame>
  );
}
