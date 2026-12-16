import { notFound } from "next/navigation";
import { comics } from "@/lib/topic-comics";
import Reader from "./Practice";

export const dynamicParams = false;
export function generateStaticParams() {
  return comics.map(({ slug }) => ({ slug }));
}

export default async function Page({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const comic = comics.find((c) => c.slug === slug);
  if (!comic) notFound();
  return <Reader key={slug} comic={comic} />;
}
