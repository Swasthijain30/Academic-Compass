const DAY = 86400000;
export const dateKey = (date = new Date()) => {
  const d = new Date(date);
  return [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('-');
};
export function shiftDate(key, n) {
  const d = new Date(key + 'T12:00:00');
  d.setDate(d.getDate()+n);
  return dateKey(d);
}
export const daysUntil = (a,b) => Math.round((new Date(b+'T12:00:00')-new Date(a+'T12:00:00'))/DAY);
export function insights(c, today = dateKey()) {
  const out = [];
  for (const s of c.subjects) {
    const a = c.attendance.filter(x=>x.subject_id===s.id);
    const present = a.filter(x=>x.present).length;
    if (a.length && present/a.length < .75) out.push({type:'attendance', text:s.name+' attendance is '+Math.round(100*present/a.length)+'%. Attend upcoming classes where possible.'});
    const marks = c.marks.filter(x=>x.subject_id===s.id);
    if (marks.length && marks.at(-1).score/marks.at(-1).total < .65) out.push({type:'performance',text:'Review '+s.name+' concepts after your latest score of '+Math.round(100*marks.at(-1).score/marks.at(-1).total)+'%.'});
  }
  for (const t of c.tasks.filter(x=>!x.done && daysUntil(today,x.due)<=3)) out.push({type:'deadline',text:t.title+' is '+(t.due<today?'overdue':'due '+t.due)+'.'});
  const pending=c.tasks.filter(x=>!x.done).length;
  out.push({type:'workload',text:pending+' pending assignment(s) and '+c.exams.filter(x=>x.due>=today).length+' upcoming exam(s).'});
  const done=c.sessions.filter(x=>x.done).length;
  out.push({type:'progress',text:done+' of '+c.sessions.length+' saved study sessions completed.'});
  const activeDays=new Set(c.sessions.filter(x=>x.done && daysUntil(x.day,today)>=0 && daysUntil(x.day,today)<7).map(x=>x.day));
  out.push({type:'consistency',text:'You completed study sessions on '+activeDays.size+' of the last 7 days.'});
  for(const e of c.exams.filter(x=>x.due>=today && daysUntil(today,x.due)<=7)){
    const prepared=c.sessions.filter(s=>s.done && s.source==='exam:'+e.id).reduce((n,s)=>n+s.minutes,0);
    out.push({type:'preparation',text:e.title+': '+prepared+' of '+e.minutes+' estimated preparation minutes completed.'});
  }
  return out;
}
export function makePlan(c, today = dateKey()) {
  const budget = c.profile.minutes;
  const subject = id => c.subjects.find(s=>s.id===id);
  const jobs = [
    ...c.tasks.filter(t=>!t.done).map(t=>({key:'task:'+t.id, title:t.title, subject_id:t.subject_id, due:t.due, minutes:t.minutes, kind:'Assignment'})),
    ...c.exams.filter(e=>e.due>=today).map(e=>({key:'exam:'+e.id,title:e.title,subject_id:e.subject_id,due:e.due,minutes:e.minutes,kind:'Exam prep'}))
  ];
  for (const j of jobs) {
    const already=c.sessions.filter(s=>s.done && s.source===j.key).reduce((n,s)=>n+s.minutes,0);
    j.left=Math.max(0,j.minutes-already);
    const latest=c.marks.filter(m=>m.subject_id===j.subject_id).at(-1);
    const support=latest && latest.score/latest.total<.65 ? 2 : 0;
    j.rank=daysUntil(today,j.due)*3-(subject(j.subject_id)?.difficulty||3)*2-(j.kind==='Assignment'?2:0)-support;
  }
  jobs.sort((a,b)=>a.rank-b.rank || a.due.localeCompare(b.due));
  const sessions=[];
  for(let d=0;d<7;d++){
    const day=shiftDate(today,d);
    let room=budget;
    // Reserve completed work already logged for today.
    room=Math.max(0,room-c.sessions.filter(s=>s.done && s.day===day).reduce((n,s)=>n+s.minutes,0));
    while(room>0){
      const j=jobs.find(x=>x.left>0 && (day<=x.due || (d===0 && x.kind==='Assignment')));
      if(!j) break;
      const minutes=Math.min(45,room,j.left);
      sessions.push({title:j.title,subject_id:j.subject_id,source:j.key,day,minutes,kind:j.kind});
      room-=minutes; j.left-=minutes;
    }
  }
  return {sessions, warnings:jobs.filter(j=>j.left>0).map(j=>j.title+' has '+j.left+' unallocated minutes.'), rationale:jobs.map(j=>j.title+' · '+j.kind+' · due '+j.due+' · difficulty '+(subject(j.subject_id)?.difficulty||3))};
}
const stop = new Set('the a an is are of to in on and or for what how why when does do explain about from with this that my me uploaded upload document documents pdf notes note please summarize summarise summary overview key topics tell give'.split(' '));
const tokens = s => [...new Set((s.toLowerCase().match(/[a-z0-9]{3,}/g)||[]).filter(w=>!stop.has(w)))];
const titleStem = title => title.replace(/\.[^.]+$/,'').trim();
const escapePattern = s => s.replace(/[.*+?^$()|[\]\\]/g,'\\$&');
export function namedMaterials(materials,query) {
  return materials.filter(m=>{
    const stem=titleStem(m.title);
    return stem && new RegExp('(^|[^a-z0-9])'+escapePattern(stem)+'(?=$|[^a-z0-9])','i').test(query);
  });
}
export function withoutMaterialTitles(query,materials) {
  let text=query;
  for(const m of materials) text=text.replace(new RegExp('(^|[^a-z0-9])'+escapePattern(titleStem(m.title))+'(?=$|[^a-z0-9])','gi'),'$1 ');
  return text;
}
export const hasSearchTerms = query => tokens(query).length>0;
function passages(m) {
  const content=m.content.replace(/\s+/g,' ').trim(), chunks=[];
  for(let start=0;start<content.length;start+=1050) {
    chunks.push({title:m.title,part:chunks.length+1,text:content.slice(start,start+1200)});
    if(start+1200>=content.length)break;
  }
  return chunks;
}
export function overviewPassages(materials) {
  return materials.flatMap(m=>{
    const parts=passages(m);
    if(parts.length<=4)return parts;
    return [0,1,2,3].map(i=>parts[Math.round(i*(parts.length-1)/3)]);
  });
}
export function retrieve(materials, query) {
  const words=tokens(query);
  return materials.flatMap(m=>{
    return passages(m).map(p=>({...p,score:words.filter(w=>tokens(p.text).includes(w)).length}));
  }).filter(x=>x.score>0).sort((a,b)=>b.score-a.score).slice(0,3);
}
export function summarize(m) {
  const lines=m.content.split(/(?<=[.!?])\s+|\n+/).map(x=>x.trim()).filter(Boolean);
  const freq=new Map();
  for(const w of tokens(m.content)) freq.set(w,(m.content.toLowerCase().split(w).length-1));
  const topics=[...freq].sort((a,b)=>b[1]-a[1]).slice(0,8).map(x=>x[0]);
  return {topics, excerpts:lines.slice(0,4)};
}
export { runAgent } from './companion.js';
