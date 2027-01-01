import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { deflateSync } from 'node:zlib';
import { createApp } from './server.js';
import { dateKey, shiftDate, makePlan, retrieve, runAgent } from './agent.js';
import { simplePdf } from './pdf.js';

// Unit tests never depend on a running local model.
process.env.OLLAMA_BASE_URL='http://127.0.0.1:1/v1';

async function fixture(t,path=':memory:'){
  const app=createApp(path);
  await new Promise(resolve=>app.server.listen(0,'127.0.0.1',resolve));
  t.after(async()=>{await new Promise(resolve=>app.server.close(resolve));app.db.close();});
  const base='http://127.0.0.1:'+app.server.address().port+'/api/';
  return {app,call:async(p,method='GET',body)=>{
    const r=await fetch(base+p,{method,headers:body?{'Content-Type':'application/json'}:undefined,body:body?JSON.stringify(body):undefined});
    return {status:r.status,data:await r.json()};
  }};
}
test('planning respects daily budget and reflects completed work',()=>{
  const a=createApp(':memory:');
  try{
    const c=a.state(), p=makePlan(c), days=new Map();
    for(const s of p.sessions)days.set(s.day,(days.get(s.day)||0)+s.minutes);
    for(const n of days.values())assert.ok(n<=c.profile.minutes);
    assert.ok(p.sessions.length>0);
    const first=p.sessions[0];
    c.sessions.push({...first,done:1});
    const p2=makePlan(c);
    assert.ok(p2.sessions.filter(s=>s.source===first.source).reduce((n,s)=>n+s.minutes,0)
      <p.sessions.filter(s=>s.source===first.source).reduce((n,s)=>n+s.minutes,0));
  }finally{a.db.close();}
});
test('HTTP CRUD, validation, approval and stale proposals',async t=>{
  const {call}=await fixture(t);
  let r=await call('state');assert.equal(r.status,200);assert.ok(r.data.subjects.length);
  r=await call('tasks','POST',{title:'Invalid',subject_id:999,due:keyDate(),minutes:30,done:false});
  assert.equal(r.status,400);
  r=await call('marks','POST',{subject_id:1,day:dateKey(),score:101,total:100});
  assert.equal(r.status,400);
  r=await call('agent','POST',{question:'Make a study plan'});
  assert.ok(r.data.draftId);assert.ok(r.data.trace.length>=3);
  const id=r.data.draftId;
  r=await call('approve','POST',{id});assert.equal(r.status,200);assert.ok(r.data.sessions.length>1);
  assert.equal((await call('approve','POST',{id})).status,404);
  r=await call('agent','POST',{question:'Replan my study schedule'});
  const stale=r.data.draftId;
  r=await call('profile','PUT',{name:'Sam',minutes:30,goals:'Pass exams',preference:'Short blocks'});
  assert.equal(r.status,200);
  assert.equal((await call('approve','POST',{id:stale})).status,409);
  r=await call('tasks','POST',{title:'New work',subject_id:1,due:shiftDate(dateKey(),3),minutes:30,done:false});
  assert.equal(r.status,201);
  const task=r.data.tasks.at(-1);
  assert.equal((await call('tasks/'+task.id,'PUT',{done:true})).data.tasks.at(-1).done,1);
  assert.equal((await call('tasks/'+task.id,'DELETE')).status,200);
});
test('frontend assets are served',async t=>{
  const {app}=await fixture(t);
  const base='http://127.0.0.1:'+app.server.address().port;
  for(const [path,needle] of [['/','Academic Compass'],['/app.js','sendQuestion'],['/style.css','.sidebar']]){
    const r=await fetch(base+path);
    assert.equal(r.status,200);assert.ok((await r.text()).includes(needle));
  }
});
function keyDate(){return dateKey();}
test('upload, retrieval and missing evidence',async t=>{
  const {call}=await fixture(t);
  const r=await call('upload','POST',{title:'notes.txt',data:Buffer.from('A semaphore coordinates concurrent processes.').toString('base64')});
  assert.equal(r.status,200);
  assert.ok(retrieve(r.data.materials,'semaphore').length);
  const a=await call('agent','POST',{question:'Explain semaphore from my uploaded notes'});
  assert.match(a.data.answer,/semaphore/i);
  const b=await call('agent','POST',{question:'Explain xylophonium from my uploaded notes'});
  assert.match(b.data.answer,/could not find/i);
  assert.equal((await call('upload','POST',{title:'bad.exe',data:'YQ=='})).status,400);
});
test('simple compressed PDF text extraction',async()=>{
  const stream=deflateSync(Buffer.from('BT /F1 12 Tf (Linked list nodes) Tj ET'));
  const pdf=Buffer.concat([Buffer.from('%PDF-1.4\n1 0 obj\n<< /Filter /FlateDecode >>\nstream\n'),stream,Buffer.from('\nendstream\nendobj\n%%EOF')]);
  assert.match(simplePdf(pdf),/Linked list nodes/);
});
test('database persists across app instances',()=>{
  const dir=mkdtempSync(join(tmpdir(),'compass-test-'));
  try{
    const path=join(dir,'test.sqlite'),a=createApp(path);
    a.db.prepare('UPDATE profile SET name=? WHERE id=1').run('Taylor');a.db.close();
    const b=createApp(path);assert.equal(b.state().profile.name,'Taylor');b.db.close();
  }finally{rmSync(dir,{recursive:true,force:true});}
});
test('LLM failure falls back to local tools',async()=>{
  const a=createApp(':memory:'),old=process.env.OPENAI_API_KEY,original=globalThis.fetch;
  try{
    process.env.OPENAI_API_KEY='test';globalThis.fetch=async()=>{throw Error('offline');};
    const r=await runAgent('Make a study plan',a.state(),[],{fetcher:globalThis.fetch});
    assert.equal(r.mode,'Local tools');assert.ok(r.plan);assert.ok(r.notice.includes('could not be reached'));
  }finally{
    globalThis.fetch=original;
    if(old===undefined)delete process.env.OPENAI_API_KEY;else process.env.OPENAI_API_KEY=old;
    a.db.close();
  }
});
