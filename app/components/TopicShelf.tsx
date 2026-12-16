import { useState } from "react";
import { comics, art } from "@/lib/topic-comics";

export default function TopicShelf({exam,changeExam,initialPage=0}:{initialPage?:number;exam:string;changeExam:(value:string)=>void}){
  const [filter,setFilter]=useState("全部主题");
  const [page,setPage]=useState(initialPage);
  const list=comics.filter(c=>c.exam===exam && (filter==="全部主题"||filter===c.subject));
  return <>
    <div className="topic-controls">
      <div className="exam-tabs">{["TOEFL","IELTS"].map(e=><button key={e} className={exam===e?"selected":""} aria-pressed={exam===e} onClick={()=>{changeExam(e);setPage(0)}}>{e}</button>)}</div>
      <div className="topic-filters">
        {["全部主题","自然科学","人文历史"].map(f=><button key={f} className={"badge "+(filter===f?"peach":"")} aria-pressed={filter===f} onClick={()=>{setFilter(f);setPage(0)}}>{f}</button>)}
        <span aria-live="polite">{page*3+1}–{Math.min(page*3+3,list.length)} / {list.length}</span>
        <button className="turn" aria-label="上一页" disabled={!page} onClick={()=>setPage(page-1)}>←</button>
        <button className="turn" aria-label="下一页" disabled={(page+1)*3>=list.length} onClick={()=>setPage(page+1)}>→</button>
      </div>
    </div>
    <div className="story-grid shelf">
      {list.slice(page*3,page*3+3).map(c=><a key={c.slug} className="paper story-card" href={`/topics/${c.slug}`}>
        <div className="cover-tile" style={art(c.index)}/>
        <div className="story-copy">
          <div className="section-heading"><span className="badge">{c.category}</span><span className="muted">三格漫画 ↗</span></div>
          <h2>{c.title}</h2><p className="muted story-english">{c.english}</p><p>{c.question}</p>
          <div className="word-preview"><p className="muted">{exam} 主题词 · {c.subject}</p>{c.words.map(w=><strong key={w}>{w}</strong>)}</div>
        </div>
      </a>)}
    </div>
  </>;
}
