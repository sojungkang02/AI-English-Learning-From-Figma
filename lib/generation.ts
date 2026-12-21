import {ParateraImage} from './paratera-image';
import {BudgetBlocked,selectedImageModel} from './paratera';
import {scenePetState,type PetSceneState,type PetEmotion,type PetAction} from './pet-state';
import {createHash,randomInt} from 'node:crypto';
import {resolveDifficulty} from './difficulty';
import {MockLLM,RemoteLLM,MockImage,RemoteImage,structured,type ImageProvider} from './providers';
import {describeCast,petSpecies,type StoryCast} from './pet-catalog';
import {findTopic,topics,type WordEntry} from './story-topics';
export const GENERATION_VERSION='fitted-companions-v5';
export type Knowledge={id:string;word:string;meaning:string;ipa:string;example:string;context:string;collocations:string[]};
export type Panel={id:string;scene:string;dialogue:string;chinese:string;targets:string[];image?:string;cast?:StoryCast;artMode?:string;emotion?:PetEmotion;action?:PetAction;petState?:PetSceneState};
export type Question={knowledgeId:string;stage:number;type:string;prompt:string;answer:string;options:string[]};
export type Comic={id:string;title:string;characters:string[];panels:Panel[];knowledge:Knowledge[];questions:Question[];mode:string;goals:string[];moderated:boolean;difficulty:string;imageMode?:string;generationVersion?:string;topic?:string;idea?:string;imageFallbacks?:number;genre?:string;style?:string;cast?:StoryCast};
export type GenerateInput={exam?:"TOEFL"|"IELTS";targetLimit?:number;difficulty:string;genre:string;style:string;idea:string;lowCost?:boolean;cast?:StoryCast};
export type GenerationOptions={onProgress?:(percent:number)=>void;variation?:number;recentDialogues?:string[]};
let sequence=randomInt(1000000);
export function localModeration(text:string){const unsafe=/色情|裸照|自杀|自残|杀死|炸弹|毒品|仇恨|身份证|手机号|\b(?:rape|porn|suicide|kill|bomb)\b|\b\d{11}\b|[\w.+-]+@[\w.-]+\.[a-z]{2,}/i.test(text);return {safe:!unsafe,reason:unsafe?'minor-safety-or-privacy':'',rewritten:unsafe?'在学校开展保护环境的友好探索':text};}
export function requestKey(input:GenerateInput){return createHash('sha256').update(JSON.stringify({version:GENERATION_VERSION,...input})).digest('hex');}
function shuffled<T>(items:T[],seed:number){const copy=[...items];let n=(seed>>>0)||1;for(let i=copy.length-1;i>0;i--){n=(Math.imul(n,1664525)+1013904223)>>>0;const j=n%(i+1);[copy[i],copy[j]]=[copy[j],copy[i]];}return copy;}
export function createLocalStory(input:GenerateInput,variation:number){
 const level=resolveDifficulty(input.difficulty),topic=findTopic(input.idea,input.genre),arc=variation%topic.arcs.length;
 const allWords=[...new Map(topics.flatMap(t=>t.words).map(w=>[w.word,w])).values()];
 const explicit=allWords.filter(w=>new RegExp('\\b'+w.word+'\\b','i').test(input.idea));
 const related:Record<string,string>={wetland:"environment",observatory:"space",archaeology:"travel"};
 const extra=input.targetLimit===8 ? topics.find(t=>t.id===related[topic.id])?.words ?? [] : [];
 const selected=[...new Map([...explicit,...shuffled(topic.words,variation+1),...extra].map(w=>[w.word,w])).values()].slice(0,input.targetLimit ? Math.max(5,input.targetLimit) : Number(level.targets));
 const knowledge:Knowledge[]=selected.map((w,i)=>({id:'word-'+w.word,word:w.word,meaning:w.meaning,ipa:w.ipa,example:w.examples[(variation+i)%w.examples.length].replace(/Pip/g,input.cast?.additional[0]?.name||input.cast?.pet.name||'Pip'),context:'',collocations:[w.collocation]}));
 const panels:Panel[]=Array.from({length:6},(_,i)=>{
  const ks=knowledge.filter((_,j)=>j%6===i);const speaker=input.cast?(i%2===1&&input.cast.additional.length?input.cast.additional[(i>>1)%input.cast.additional.length].name:input.cast.pet.name):'';const storyLine=input.cast&&topic.id==='space'&&arc===0?['Welcome to our Mars school!','Our class map has gone missing.','Look! Paper marks lead outside.','We need a safe way across.','There is the map beside the greenhouse!','We are home before the final bell.'][i]:topic.arcs[arc][i];const lead=(speaker?speaker+': ':'')+storyLine;
  return {id:'panel-'+i,...scenePetState(lead,i),scene:`${topic.label}: ${topic.setting}. Story beat ${i+1}: ${topic.hints[arc][i]}. Action: ${lead} ${ks.map(k=>k.example).join(' ')} Camera: ${['wide establishing view','medium reaction shot','close-up discovery','over-the-shoulder planning','dynamic action shot','wide celebratory ending'][i]}. ${input.cast?describeCast(input.cast).join(' '):'Mia and Pip remain consistent.'}`,dialogue:[lead,...ks.map(k=>k.example)].join(' '),chinese:`${topic.hints[arc][i]}。${ks.map(k=>`${k.word}：${k.meaning}`).join('；')}`,targets:ks.map(k=>k.id)};
 });
 knowledge.forEach(k=>{k.context=panels.find(p=>p.targets.includes(k.id))!.dialogue;});
 const questions:Question[]=knowledge.flatMap((k,i)=>[3,2,1,0].map(stage=>{
  const type=stage===3?'meaning':stage===2?'cloze':stage===1?'collocation':i%2?'sentence':'usage';
  return {knowledgeId:k.id,stage,type,prompt:stage===3?`“${k.word}” 在漫画中的含义是什么？`:stage===2?k.example.replace(new RegExp('\\b'+k.word+'\\b','ig'),'_____'):stage===1?`选择与 “${k.word}” 搭配正确的短语`:i%2?`用 “${k.word}” 写一个完整的英语句子。`:`选择 “${k.word}” 的正确用法。`,answer:stage===3?k.meaning:stage===2?k.word:stage===1?k.collocations[0]:k.example,options:stage===3?[k.meaning,...knowledge.filter(x=>x.id!==k.id).slice(0,3).map(x=>x.meaning)]:stage===2?[k.word,...knowledge.filter(x=>x.id!==k.id).slice(0,3).map(x=>x.word)]:stage===1?[k.collocations[0],...knowledge.filter(x=>x.id!==k.id).slice(0,3).map(x=>x.collocations[0])]:i%2?[]:[k.example,`She ${k.word} yesterday is.`,`They is ${k.word}.`,`A ${k.word} are go.`]};
 }));
 return {knowledge,panels,questions,characters:input.cast?describeCast(input.cast):['Mia: curious student, dark bob hair, warm skin, mustard jacket and navy trousers; cream spacesuit in space or underwater','Pip: friendly small yellow cube robot, dark teal face screen, two mint eyes, short articulated arms'],title:`${topic.title} · ${topic.hints[arc][0]}`,goals:knowledge.map(k=>`在${topic.label}故事中掌握 ${k.word} 的含义与用法`),topic};
}
const imageCache=new Map<string,string>();
export async function generateComic(input:GenerateInput,options:GenerationOptions={}):Promise<Comic>{
 const school = process.env.LLM_PROVIDER === 'paratera';
 try {
   return await generateWithProvider(input,options,school);
 } catch (error) {
   if (!school || !(error instanceof BudgetBlocked)) throw error;
   console.warn('[ComicLingo] Paratera blocked:',error.message);
   return generateWithProvider({...input,lowCost:true},options,false);
 }
}

async function generateWithProvider(input:GenerateInput,options:GenerationOptions,school:boolean):Promise<Comic>{
 resolveDifficulty(input.difficulty);
 if(input.cast){if(!petSpecies.some(p=>p.id===input.cast!.pet.species)||input.cast.additional.length>2)throw new Error('角色设定无效');if(!localModeration(JSON.stringify(input.cast)).safe)throw new Error('角色信息不适合未成年人，请使用友好的虚构角色');const names=[input.cast.pet.name,...input.cast.additional.map(c=>c.name.trim())];if(names.some(n=>!n)||new Set(names).size!==names.length)throw new Error('请为每个角色填写不同的名字');}
 const moderation=localModeration(input.idea);const safeInput={...input,idea:moderation.rewritten};
 const deepseek=process.env.LLM_PROVIDER==='deepseek';
 const useRemote=school||deepseek||process.env.LLM_PROVIDER==='remote';
 if(useRemote&&!school&&!deepseek&&!process.env.LLM_API_KEY)throw new Error('请在服务器环境变量中设置 LLM_API_KEY，或使用本地主题模式');
 const provider=useRemote?new RemoteLLM():new MockLLM();
 let variation=options.variation??++sequence;
 let local=createLocalStory(safeInput,variation);
 // Also avoid repeats across server restarts, using recent user-visible dialogue.
 for(let attempt=0;attempt<12&&options.recentDialogues?.includes(local.panels.map(p=>p.dialogue).join('\n'));attempt++)local=createLocalStory(safeInput,++variation);
 const context={request:safeInput,difficulty:resolveDifficulty(input.difficulty),variation,avoidRepeating:options.recentDialogues?.slice(0,3)||[]};
 const audit=await structured<{safe:boolean;reason:string;rewritten:string}>(provider,'moderation',useRemote?context:moderation);
 if(!audit.safe){safeInput.idea=audit.rewritten||'友好的校园冒险';local=createLocalStory(safeInput,variation);}
 const safeContext={...context,request:safeInput};
 options.onProgress?.(8);
 const goals=await structured<{goals:string[]}>(provider,'goals',useRemote?safeContext:{goals:local.goals});
 options.onProgress?.(15);
 const script=await structured<{title:string;characters:string[];panels:Panel[]}>(provider,'script',useRemote?{...safeContext,goals}:{title:local.title,characters:local.characters,panels:local.panels});
 options.onProgress?.(25);
 if(script.panels.length!==6)throw new Error('MVP 必须生成六个分镜');
 const extracted=await structured<{knowledge:Knowledge[]}>(provider,'knowledge',useRemote?{...safeContext,script,goals}:{knowledge:local.knowledge});
 if(school) alignTargets(script.panels,extracted.knowledge);
 options.onProgress?.(35);
 const quiz=await structured<{questions:Question[]}>(provider,'quiz',useRemote?{...safeContext,script,knowledge:extracted.knowledge}:{questions:local.questions});
 if(input.cast){const names=[input.cast.pet.name,...input.cast.additional.map(c=>c.name)];for(const name of names){if(!script.characters.some(c=>c.includes(name))||!script.panels.some(p=>p.dialogue.includes(name)||p.scene.includes(name)))throw new Error('漫画缺少指定角色 '+name);}if(script.panels.some(p=>!p.scene.includes(input.cast!.pet.name)))throw new Error('每个分镜都必须包含你的学习小伙伴');}
 const ids=new Set(extracted.knowledge.map(k=>k.id));if(ids.size!==extracted.knowledge.length)throw new Error('知识点 ID 重复');
 for(const k of extracted.knowledge){if(!script.panels.some(p=>p.dialogue.toLowerCase().includes(k.word.toLowerCase())&&p.targets.includes(k.id)))throw new Error('目标词未出现在漫画对话中');for(const stage of [3,2,1,0]){const qs=quiz.questions.filter(q=>q.knowledgeId===k.id&&q.stage===stage);if(qs.length!==1)throw new Error('四阶段题目不完整');const q=qs[0];if(q.type!=='sentence'&&(!q.options.includes(q.answer)||new Set(q.options).size!==q.options.length))throw new Error('测验选项无效');}}
 if(script.panels.some(p=>p.targets.some(id=>!ids.has(id)))||quiz.questions.some(q=>!ids.has(q.knowledgeId)))throw new Error('未知知识点引用');
 if(!localModeration(JSON.stringify({script,knowledge:extracted,quiz})).safe)throw new Error('生成内容未通过安全审核，请更换设想重试');
 if(options.recentDialogues?.includes(script.panels.map(p=>p.dialogue).join('\n')))throw new Error('生成内容与最近的故事重复，请重新生成');
 if(deepseek) console.info('[ComicLingo] DeepSeek text validated: 6 panels, '+extracted.knowledge.length+' words, '+quiz.questions.length+' questions');
 if(school) console.info('[ComicLingo] Paratera text validated: 6 panels');
 options.onProgress?.(45);
 const schoolImages=school && process.env.IMAGE_PROVIDER==='paratera' && !input.lowCost;
 const wantsRemoteImages=schoolImages || (!school&&process.env.IMAGE_PROVIDER==='remote'&&!input.lowCost);
 if(wantsRemoteImages&&!schoolImages&&!process.env.IMAGE_API_KEY&&!process.env.LLM_API_KEY)throw new Error('请在服务器环境变量中设置 IMAGE_API_KEY 后启用 AI 作画');
 const images:ImageProvider=schoolImages?new ParateraImage():wantsRemoteImages?new RemoteImage():new MockImage();let imageFallbacks=0;
 const coast=schoolImages && input.cast?.pet.species==='capybara' &&
   /海洋|海滩|沙滩|beach|coast|ocean|海岸|바다|해양/i.test([input.idea,...script.panels.map(p=>p.scene)].join(' ')) &&
   /污染|垃圾|塑料|pollut|litter|plastic|trash|오염/i.test([input.idea,...script.panels.map(p=>p.dialogue)].join(' '));
 // Bounded concurrency avoids holding six image requests at once on a small demo instance.
 for(let offset=0;offset<script.panels.length;){
  const batch=script.panels.slice(offset,offset+(schoolImages && offset===0 ? 1 : 2));
  await Promise.all(batch.map(async(p,j)=>{
  const i=offset+j;const derived=scenePetState(p.dialogue,i);p.petState={emotion:p.emotion||derived.emotion,action:p.action||derived.action};if(input.cast)p.scene+=` Pet expression: ${p.petState.emotion}; pet action: ${p.petState.action}.`;const imageContext={idea:safeInput.idea,genre:input.genre,characters:script.characters,variation,theme:useRemote?undefined:local.topic.id,cast:input.cast,petState:p.petState};
  const key=createHash('sha256').update(JSON.stringify({scene:p.scene,style:input.style,provider:schoolImages?selectedImageModel():wantsRemoteImages?'remote':'local',characters:script.characters,variation})).digest('hex');
  let src=imageCache.get(key);for(let attempt=0;!src&&attempt<(schoolImages?1:2);attempt++){try{src=await images.generate(p.scene,i,input.style,imageContext);}catch{}}
  const fallback=!src; if(!src){imageFallbacks++;src=await new MockImage().generate(p.scene,i,input.style,imageContext);}p.image=src;p.cast=input.cast;p.artMode=src.startsWith('data:image/png')?'remote':'local';
  if(schoolImages && fallback){
    if(coast){ p.image='/artwork/coast.png'; p.artMode='coast-'+i; }
    else p.image=await pixelFallback(src,i);
    return;
  }
  // Bounded cache; comics themselves remain persisted in SQLite.

  if(imageCache.size>=72)imageCache.delete(imageCache.keys().next().value!);imageCache.set(key,src);
 }));offset+=batch.length;options.onProgress?.(45+Math.round(53*offset/script.panels.length));}
 return {id:crypto.randomUUID(),...script,knowledge:extracted.knowledge,questions:quiz.questions,goals:goals.goals,mode:useRemote?'remote':'local',moderated:!moderation.safe||!audit.safe,difficulty:input.difficulty,imageMode:schoolImages && imageFallbacks===6?'local':wantsRemoteImages?(imageFallbacks?'mixed':'remote'):'local',imageFallbacks,generationVersion:GENERATION_VERSION,topic:local.topic.label,idea:safeInput.idea,genre:input.genre,style:input.style,cast:input.cast};
}

// Separate generation stages can disagree on panel IDs. Anchor each card to
// a real occurrence before spending tokens on its questions.
function alignTargets(panels: Panel[], knowledge: Knowledge[]) {
  const targets = panels.map(() => [] as string[]);
  const seen = new Set<string>();
  for (const k of knowledge) {
    if (seen.has(k.id)) throw new Error('知识点 ID 重复');
    seen.add(k.id);
    k.word = k.word.trim();
    const literal = k.word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const pattern = new RegExp('(?<![a-z])' + literal + '(?![a-z])', 'i');
    const matches = panels.filter(p => pattern.test(p.dialogue));
    if (!literal || !matches.length)
      throw new Error('漫画对话中缺少完整的目标词，已暂停生成测验');
    const tagged = matches.filter(p => p.targets.includes(k.id));
    const selected = tagged.length ? tagged : [matches.find(p => p.dialogue === k.context) ?? matches[0]];
    for (const panel of selected) targets[panels.indexOf(panel)].push(k.id);
    k.context = selected[0].dialogue;
  }
  panels.forEach((panel, i) => { panel.targets = targets[i]; });
}

async function pixelFallback(src:string, index:number) {
  if(!src.startsWith('data:image/svg+xml;base64,')) return src;
  const sharp=(await import('sharp')).default;
  const svg=Buffer.from(src.split(',')[1],'base64').toString().replace(/<text .*?<\/text>/g,'');
  const width=[768,520,400,680,480,760][index];
  const height=Math.round(width*9/16);
  const raster=await sharp(Buffer.from(svg)).extract({left:[16,50,18,90,25,22][index],
    top:Math.min(449-height,Math.round(260-height/2)),width,height})
    .resize(240,135).png({palette:true,colours:64,dither:0}).toBuffer();
  return 'data:image/png;base64,'+raster.toString('base64');
}
