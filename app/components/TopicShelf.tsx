import { useRef, useState } from "react";

const comics = [
  ["动物认知","镜子测试","The Mirror Test","镜子里的伙伴是谁？","What a curious experiment! That stranger has a red spot.","I touch my nose. So does he!","I recognize myself! Is this self-awareness?","experiment self-awareness recognize"],
  ["古生物学","恐龙灭绝","Extinction of the Dinosaurs","化石里藏着怎样的秘密？","Look at this fossil! What caused the dinosaurs’ demise?","Paleontologists found a thin layer of asteroid dust.","So the trail leads from these bones to the sky!","demise paleontologists fossil"],
  ["考古学","特奥蒂瓦坎的崛起","The Rise of Teotihuacan","古城是如何繁荣起来的？","Was this pyramid once alone?","An archaeological map shows homes and workshops all around it.","A whole metropolis! Trade helped the integration of different communities.","metropolis archaeological integration"],
  ["地质学","地中海的地质历史","The Geologic History of the Mediterranean","山顶为什么会有贝壳？","A seashell up here?","Geologists say layers of sediment formed under water.","Then the land rose! My shell invites more investigation.","geologists investigation sediment"],
  ["植物学","传粉与受精","Pollination and Fertilization","蜜蜂给花朵送来了什么？","I came for nectar!","Yellow pollen stuck to my feet. Now it’s on the next flower.","That tiny delivery makes fertilization possible!","nectar pollen fertilization"],
  ["天文学","日食与月食","Eclipses of the Sun and Moon","是谁遮住了太阳？","The Moon is blocking the Sun. A solar eclipse!","What happens when Earth gets in the middle?","Its shadow falls on the Moon. A lunar eclipse in our little corner of the universe!","solar eclipse|lunar eclipse|universe"],
  ["古代文明","古代美索不达米亚","Ancient Mesopotamia","两河之间怎样种庄稼？","I wrote a question in cuneiform. How did farms survive dry summers?","Follow these canals! Irrigation systems carried water to the fields.","Enough grain to feed a civilization!","cuneiform|irrigation systems|civilization"],
  ["生态学","鸟类迁徙","Bird Migration","候鸟为什么在这里停留？","Why do birds migrate so far?","They follow food and warmth. But even wings need a break.","These wetlands are perfect resting places!","migrate|wetlands|resting places"],
  ["古代文明","古代文明","What Can a Clay Bowl Tell Us?","陶碗上的划痕说明了什么？","Is this little bowl a valuable artifact?","Look! Those tiny marks match the shape of wheat grains.","So our criteria for value should include the clues it holds!","artifact|tiny marks|criteria"],
  ["教育与社会","教育机会与公平","Who Gets into the Advanced Class?","谁有机会进入进阶班？","A paid course is a prerequisite? Then I can’t apply!","Wait! The school changed the criteria. A free exam counts too.","I passed! Now I’m eligible.","prerequisite eligible criteria"],
  ["生态学","生物多样性","Where Did the Wetland Birds Go?","水鸟都去了哪里？","The pond is full, but where are the birds?","Deep water flooded their foraging habitat. Look along the shallow bank!","There they are! We should monitor the water level.","foraging habitat|shallow|monitor"],
  ["天文学","天文与观测","A Signal from Space?","神秘信号来自太空吗？","A recurring signal every day at noon!","My hypothesis is a distant star. But why only at lunch?","The microwave! Sometimes the simplest explanation wins.","recurring signal|hypothesis|explanation"],
  ["日常出行","赶火车","The Race for the Train","最后一分钟能赶上吗？","Oh no! My train is leaving!","Check the destination. That train is going back to our point of origin.","Ours leaves in ten minutes. Just enough time to check the ticket’s validity!","origin destination validity"],
  ["日常出行","铁路定期票","Railway Season Ticket","每天乘车怎么买票最划算？","Another queue for a ticket!","A season ticket gives me unlimited travel on this route.","It costs less than twenty standard fares. Sold!","season ticket|unlimited travel|standard"],
  ["物理学","交通流的物理学","The Physics of Traffic Behavior","没有事故，为什么还会堵车？","Cars were flowing easily a minute ago!","One driver braked spontaneously. Each car behind slowed a little more.","A tiny fluctuation became a wave moving backward!","flowing spontaneously fluctuation"],
  ["科学史","玛丽·居里的科学生涯","Marie Curie: A Life in Science","实验室里发现了什么？","Marie left Poland to study in Paris.","She and Pierre worked in a laboratory, measuring radioactivity in rocks.","One rock was far too active! That clue led to the discovery of new elements.","Poland laboratory radioactivity"],
].map(([category,title,english,question,...rest],index)=>({
  category,title,english,question,index,lines:rest.slice(0,3),
  words:rest[3].split(rest[3].includes("|")?"|":" "),
  subject:[2,6,8,9,12,13,15].includes(index)?"人文历史":"自然科学"
}));

export default function TopicShelf({exam,changeExam}:{exam:string;changeExam:(value:string)=>void}){
  const [filter,setFilter]=useState("全部主题");
  const [page,setPage]=useState(0);
  const [current,setCurrent]=useState(comics[0]);
  const reader=useRef<HTMLDialogElement>(null);
  const list=comics.filter(c=>(c.index<8)===(exam==="TOEFL") && (filter==="全部主题"||filter===c.subject));
  function art(index:number){
    return {backgroundPosition:(index%4)*100/3+"% "+Math.floor(index/4)*100/3+"%"};
  }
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
      {list.slice(page*3,page*3+3).map(c=><button key={c.index} className="paper story-card" onClick={()=>{setCurrent(c);reader.current?.showModal();reader.current?.scrollTo(0,0)}}>
        <div className="cover-tile" style={art(c.index)}/>
        <div className="story-copy">
          <div className="section-heading"><span className="badge">{c.category}</span><span className="muted">三格漫画 ↗</span></div>
          <h2>{c.title}</h2><p className="muted story-english">{c.english}</p><p>{c.question}</p>
          <div className="word-preview"><p className="muted">{exam} 主题词 · {c.subject}</p>{c.words.map(w=><strong key={w}>{w}</strong>)}</div>
        </div>
      </button>)}
    </div>
    <dialog className="mini-reader" ref={reader} aria-labelledby="comic-title">
      <button className="button primary" onClick={()=>reader.current?.close()}>← 返回主题</button>
      <h2 id="comic-title">{current.title}</h2><p>{current.english}</p>
      <div className="panels">{current.lines.map((line,i)=><figure key={i}>
        <div><div className="cover-tile" style={art(current.index)}/></div>
        <figcaption>{line}</figcaption>
      </figure>)}</div>
    </dialog>
  </>;
}
