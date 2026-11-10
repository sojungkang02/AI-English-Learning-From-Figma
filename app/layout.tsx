import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "ComicLingo · 一格漫画，一点成长",
  description: "用漫画学习英语，完成语境填空与主动拼写，和小伙伴一起慢慢成长。",
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
