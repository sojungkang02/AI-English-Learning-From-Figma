"use client";
import {useState} from "react";

export default function Practice({words,lines}:{words:string[];lines:string[]}) {
  const [answers,setAnswers]=useState<Record<number,string>>({});
  const score=words.filter((word,i)=>answers[i]===word).length;
  return <>
    {words.map((word,i)=>{
      const match=new RegExp(word,"i");
      const prompt=lines.find(line=>match.test(line))!.replace(match,"______");
      return <fieldset key={word}>
        <legend>{i+1}. {prompt}</legend>
        {[...words].sort().map(option=><button key={option}
          aria-pressed={answers[i]===option}
          disabled={answers[i]===word}
          onClick={()=>setAnswers(prev=>({...prev,[i]:option}))}>{option}</button>)}
        <p role="status">{answers[i] && (answers[i]===word?"✓ 正确！":"再试一次，看看漫画里的提示。")}</p>
      </fieldset>
    })}
    <p aria-live="polite">答对 {score} / {words.length} {score===words.length && " · 练习完成！"}</p>
    <button className="button" onClick={()=>setAnswers({})}>重新练习</button>
  </>;
}
