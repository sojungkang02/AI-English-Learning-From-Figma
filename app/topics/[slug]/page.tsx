import { notFound } from "next/navigation";
import { PencilLine, ArrowLeft } from "lucide-react";
import { comics, art } from "@/lib/topic-comics";
import Practice from "./Practice";

export const dynamicParams = false;
export function generateStaticParams() {
  return comics.map(({slug}) => ({slug}));
}

export default async function Reader({params}:{params:Promise<{slug:string}>}) {
  const {slug} = await params;
  const comic = comics.find(c=>c.slug===slug);
  if (!comic) notFound();
  const {title,lines,words,exam,category,english,index} = comic;
  const pattern = new RegExp(`(${words.join("|")})`,"gi");
  return <main className="topic-reader" id="reading">
    <header>
      <a href={"/topics#"+slug}><ArrowLeft size={18}/> 主题学习</a>
      <a className="button primary" href="#practice"><PencilLine size={19}/> 练习</a>
    </header>
    <p className="muted">{exam}　/　{category}</p>
    <h1>漫画阅读 · {title}</h1>
    <p>{english}</p>
    <div className="panels">{lines.map((line,i)=><figure key={line}>
      <div><div className="cover-tile" style={art(index)}/></div>
      <figcaption>{line.split(pattern).map((part,j)=>j%2?<mark key={j}>{part}</mark>:part)}</figcaption>
    </figure>)}</div>
    <section id="practice" tabIndex={-1}>
      <h2>练习 · {title}</h2>
      <p>根据漫画内容，选择合适的单词或短语填空。</p>
      <Practice words={words} lines={lines}/>
      <a href="#reading">↑ 返回漫画</a>
    </section>
  </main>
}
