import http from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { dateKey, shiftDate, insights, makePlan, runAgent, summarize } from './agent.js';
import { extractPdf } from './pdf.js';
import { ollamaModel } from './companion.js';

const root = new URL('./', import.meta.url);
const fields={
  subjects:['name','difficulty'],
  tasks:['title','subject_id','due','minutes','done'],
  exams:['title','subject_id','due','minutes'],
  attendance:['subject_id','day','present'],
  marks:['subject_id','day','score','total'],
  classes:['subject_id','weekday','time'],
  sessions:['title','subject_id','source','day','minutes','kind','done'],
  materials:['title','content']
};
const schema=`
CREATE TABLE IF NOT EXISTS profile(id INTEGER PRIMARY KEY CHECK(id=1), name TEXT NOT NULL, minutes INTEGER NOT NULL, goals TEXT NOT NULL, preference TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS subjects(id INTEGER PRIMARY KEY, name TEXT NOT NULL, difficulty INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS tasks(id INTEGER PRIMARY KEY, title TEXT NOT NULL, subject_id INTEGER NOT NULL REFERENCES subjects(id), due TEXT NOT NULL, minutes INTEGER NOT NULL, done INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS exams(id INTEGER PRIMARY KEY, title TEXT NOT NULL, subject_id INTEGER NOT NULL REFERENCES subjects(id), due TEXT NOT NULL, minutes INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS attendance(id INTEGER PRIMARY KEY, subject_id INTEGER NOT NULL REFERENCES subjects(id), day TEXT NOT NULL, present INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS marks(id INTEGER PRIMARY KEY, subject_id INTEGER NOT NULL REFERENCES subjects(id), day TEXT NOT NULL, score REAL NOT NULL, total REAL NOT NULL);
CREATE TABLE IF NOT EXISTS classes(id INTEGER PRIMARY KEY, subject_id INTEGER NOT NULL REFERENCES subjects(id), weekday INTEGER NOT NULL, time TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS sessions(id INTEGER PRIMARY KEY, title TEXT NOT NULL, subject_id INTEGER NOT NULL REFERENCES subjects(id), source TEXT NOT NULL, day TEXT NOT NULL, minutes INTEGER NOT NULL, kind TEXT NOT NULL, done INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS materials(id INTEGER PRIMARY KEY, title TEXT NOT NULL, content TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS drafts(id TEXT PRIMARY KEY, payload TEXT NOT NULL, created TEXT NOT NULL);
`;
function fail(message,status=400){ const e=Error(message); e.status=status; throw e; }
function validDay(s){ return typeof s==='string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)) && new Date(s+'T12:00:00Z').toISOString().slice(0,10)===s; }
function integer(v,min,max,label){ if(!Number.isInteger(v)||v<min||v>max) fail(label+' must be between '+min+' and '+max+'.'); return v; }
function str(v,max,label){ if(typeof v!=='string'||!v.trim()||v.length>max) fail(label+' is required (maximum '+max+' characters).'); return v.trim(); }
function validate(db,table,input){
  const o={};
  for(const f of fields[table]){
    const v=input[f];
    if(f==='subject_id'){
      o[f]=integer(Number(v),1,2147483647,'Subject');
      if(!db.prepare('SELECT id FROM subjects WHERE id=?').get(o[f])) fail('Subject does not exist.');
    } else if(f==='due'||f==='day'){
      if(!validDay(v)) fail('Enter a valid date.'); o[f]=v;
    } else if(f==='minutes') o[f]=integer(Number(v),1,1440,'Minutes');
    else if(f==='difficulty') o[f]=integer(Number(v),1,5,'Difficulty');
    else if(f==='weekday') o[f]=integer(Number(v),0,6,'Weekday');
    else if(f==='time'){if(typeof v!=='string'||!/^([01]\d|2[0-3]):[0-5]\d$/.test(v)) fail('Enter a valid time.'); o[f]=v;}
    else if(f==='done'||f==='present'){ if(![true,false,0,1].includes(v)) fail('Expected a boolean.'); o[f]=Number(v); }
    else if(f==='score'||f==='total'){
      const n=Number(v); if(!Number.isFinite(n)||n<0||n>10000) fail('Marks must be valid nonnegative numbers.'); o[f]=n;
    } else o[f]=str(v,f==='content'?1000000:250,f);
  }
  if(table==='marks' && (o.total<=0||o.score>o.total)) fail('Score must be at most the positive total.');
  return o;
}
function insert(db,table,o){
  const keys=fields[table];
  return db.prepare('INSERT INTO '+table+' ('+keys.join(',')+') VALUES ('+keys.map(()=>'?').join(',')+')').run(...keys.map(k=>o[k])).lastInsertRowid;
}
function seed(db){
  const today=dateKey();
  db.prepare('INSERT INTO profile VALUES (1,?,?,?,?)').run('Alex Morgan',90,'Prepare consistently for semester exams','Focused 45-minute blocks');
  const sub=db.prepare('INSERT INTO subjects(name,difficulty) VALUES (?,?)');
  sub.run('Data Structures',5); sub.run('Discrete Mathematics',4); sub.run('Operating Systems',3);
  insert(db,'tasks',{title:'Linked list lab report',subject_id:1,due:shiftDate(today,2),minutes:90,done:0});
  insert(db,'tasks',{title:'Set theory problem sheet',subject_id:2,due:shiftDate(today,4),minutes:60,done:0});
  insert(db,'exams',{title:'Data Structures midterm',subject_id:1,due:shiftDate(today,6),minutes:180});
  insert(db,'exams',{title:'Operating Systems quiz',subject_id:3,due:shiftDate(today,9),minutes:90});
  for(let i=0;i<8;i++) insert(db,'attendance',{subject_id:1,day:shiftDate(today,-i-1),present:i!==3?1:0});
  for(let i=0;i<6;i++) insert(db,'attendance',{subject_id:2,day:shiftDate(today,-i-1),present:i<4?1:0});
  insert(db,'marks',{subject_id:1,day:shiftDate(today,-14),score:72,total:100});
  insert(db,'marks',{subject_id:1,day:shiftDate(today,-3),score:78,total:100});
  insert(db,'marks',{subject_id:2,day:shiftDate(today,-5),score:61,total:100});
  insert(db,'classes',{subject_id:1,weekday:1,time:'09:00'});
  insert(db,'classes',{subject_id:2,weekday:3,time:'11:00'});
  insert(db,'materials',{title:'Data Structures starter notes',content:'A linked list stores elements in nodes. Each node contains a value and a reference to the next node. Inserting at the head takes constant time. A stack follows last in, first out ordering. A queue follows first in, first out ordering.'});
  db.exec('INSERT INTO sessions(title,subject_id,source,day,minutes,kind,done) VALUES (\'Review notes\',1,\'history\',\''+shiftDate(today,-1)+'\',45,\'Review\',1)');
}
export function createApp(path=process.env.DB_PATH||fileURLToPath(new URL('academic.sqlite',root))){
  const db=new DatabaseSync(path);
  db.exec('PRAGMA foreign_keys=ON; '+schema);
  if(!db.prepare('SELECT id FROM profile').get()){
    db.exec('BEGIN');
    try{seed(db);db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}
  }
  function state(){
    const c={profile:db.prepare('SELECT * FROM profile WHERE id=1').get()};
    for(const t of Object.keys(fields)) c[t]=db.prepare('SELECT * FROM '+t+' ORDER BY '+(t==='marks'?'day,id':'id')).all();
    c.insights=insights(c);
    c.llm=true;
    c.llmModel=ollamaModel();
    return c;
  }
  const server=http.createServer(async(req,res)=>{
    const json=(v,status=200)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(v));};
    try{
      const url=new URL(req.url,'http://localhost'), p=url.pathname;
      if(req.method==='GET' && ['/','/app.js','/style.css'].includes(p)){
        const file=p==='/'?'index.html':p.slice(1);
        const type=file.endsWith('.js')?'text/javascript':file.endsWith('.css')?'text/css':'text/html';
        res.writeHead(200,{'Content-Type':type+'; charset=utf-8'});res.end(await readFile(new URL(file,root)));return;
      }
      if(req.method==='GET' && p==='/api/state') return json(state());
      let body={};
      if(['POST','PUT'].includes(req.method)){
        let size=0;const chunks=[];
        for await(const chunk of req){size+=chunk.length;if(size>8000000) fail('Upload is too large.',413);chunks.push(chunk);}
        try{body=JSON.parse(Buffer.concat(chunks).toString()||'{}');}catch{fail('Invalid JSON.');}
        if(!body||typeof body!=='object'||Array.isArray(body)) fail('Expected an object.');
      }
      if(req.method==='PUT' && p==='/api/profile'){
        const name=str(body.name,80,'Name'),minutes=integer(Number(body.minutes),15,720,'Daily minutes');
        db.prepare('UPDATE profile SET name=?,minutes=?,goals=?,preference=? WHERE id=1').run(name,minutes,String(body.goals||'').slice(0,250),String(body.preference||'').slice(0,250));
        return json(state());
      }
      if(req.method==='POST' && p==='/api/agent'){
        const q=str(body.question,1000,'Question');
        const result=await runAgent(q,state(),body.history);
        if(result.plan){
          result.draftId=randomUUID();
          db.prepare('INSERT INTO drafts VALUES (?,?,?)').run(result.draftId,JSON.stringify(result.plan),new Date().toISOString());
        }
        return json(result);
      }
      if(req.method==='POST' && p==='/api/approve'){
        const draft=db.prepare('SELECT * FROM drafts WHERE id=?').get(String(body.id||''));
        if(!draft) fail('Draft expired or already approved.',404);
        const plan=JSON.parse(draft.payload);
        // Recompute against current records to avoid saving stale proposals.
        if(JSON.stringify(plan)!==JSON.stringify(makePlan(state()))) fail('Academic records changed. Generate a fresh plan.',409);
        db.exec('BEGIN');
        try{
          db.prepare('DELETE FROM sessions WHERE done=0 AND day>=?').run(dateKey());
          for(const s of plan.sessions) insert(db,'sessions',{...s,done:0});
          db.prepare('DELETE FROM drafts WHERE id=?').run(draft.id);db.exec('COMMIT');
        }catch(e){db.exec('ROLLBACK');throw e;}
        return json(state());
      }
      if(req.method==='POST' && p==='/api/upload'){
        const title=str(body.title,200,'Filename'), ext=title.split('.').at(-1).toLowerCase();
        const bytes=Buffer.from(String(body.data||''),'base64');
        if(!bytes.length||bytes.length>5000000) fail('Choose a file up to 5 MB.');
        let content;
        if(ext==='txt'||ext==='md') content=bytes.toString('utf8');
        else if(ext==='pdf'){
          try{
            content=await extractPdf(bytes);
          }catch{fail('PDF could not be read. Check that it is an unencrypted text-layer PDF and dependencies are installed.');}
        } else fail('Only PDF, TXT and MD files are supported.');
        if(!content.trim()) fail('No text found. Scanned PDFs require OCR before upload.');
        insert(db,'materials',validate(db,'materials',{title,content:content.slice(0,1000000)}));
        return json(state());
      }
      const summary=p.match(/^\/api\/materials\/(\d+)\/summary$/);
      if(req.method==='GET' && summary){
        const m=db.prepare('SELECT * FROM materials WHERE id=?').get(Number(summary[1]));
        if(!m) fail('Material not found.',404);return json(summarize(m));
      }
      const match=p.match(/^\/api\/([a-z]+)(?:\/(\d+))?$/);
      if(match && Object.hasOwn(fields,match[1])){
        const [,table,id]=match;
        if(req.method==='POST'&&!id && !['sessions','materials'].includes(table)){
          insert(db,table,validate(db,table,body));return json(state(),201);
        }
        if(id && ['PUT','DELETE'].includes(req.method)){
          const current=db.prepare('SELECT * FROM '+table+' WHERE id=?').get(Number(id));
          if(!current) fail('Record not found.',404);
          if(req.method==='DELETE'){
            try{db.prepare('DELETE FROM '+table+' WHERE id=?').run(Number(id));}
            catch{fail('This record is used by other academic records. Remove those records first.',409);}
          }else{
            const o=validate(db,table,{...current,...body}), keys=fields[table];
            db.prepare('UPDATE '+table+' SET '+keys.map(k=>k+'=?').join(',')+' WHERE id=?').run(...keys.map(k=>o[k]),Number(id));
          }
          return json(state());
        }
      }
      fail('Route not found.',404);
    }catch(e){json({error:e.status?e.message:'Could not complete the request.'},e.status||500);}
  });
  return {server,db,state};
}
if(process.argv[1] && fileURLToPath(import.meta.url)===process.argv[1]){
  const {server}=createApp();
  server.listen(Number(process.env.PORT||3000),'127.0.0.1',()=>console.log('Academic Compass: http://127.0.0.1:'+(process.env.PORT||3000)));
}
