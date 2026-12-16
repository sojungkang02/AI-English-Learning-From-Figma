"use client";

import { useState } from "react";
import { RoomArt, PixelPet } from "../components/PixelArt";
import { EmotionPreview } from "../components/EmotionPreview";
import { themes, levelThresholds } from "@/lib/themes";

const animals = {capybara:"水豚", cat:"猫咪", sheep:"小羊", dog:"狗狗", rabbit:"兔子"};

export default function Rooms() {
  const [level,setLevel] = useState(1);
  const [species,setSpecies] = useState<keyof typeof animals>("capybara");
  return <main className="theme-preview">
    <a href="/">← ComicLingo</a>
    <h1>伙伴成长图鉴</h1>
    <div className="theme-animals">
      {Object.entries(animals).map(([id,name])=>
        <button className="button" key={id} aria-pressed={id===species}
          onClick={()=>setSpecies(id as keyof typeof animals)}>{name}</button>)}
    </div>
    <div className="room-scene">
      <RoomArt level={level}/>
      <span className="badge">Lv.{level} · {themes[level-1]}</span>
      <PixelPet species={species} level={level} className="room-pet"/>
    </div>
    <div className="growth-grid">
      {themes.map((theme,i)=><button key={theme} aria-pressed={level===i+1}
        onClick={()=>setLevel(i+1)}>
        <b>Lv.{i+1}</b>
        <PixelPet species={species} level={i+1}/>
        <h3>{theme}</h3>
        <small>{levelThresholds[i]} 成长值</small>
      </button>)}
    </div>
    <EmotionPreview key={species+level} species={species} name={animals[species]} level={level}/>
  </main>;
}
