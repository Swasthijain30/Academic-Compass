import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from './server.js';
import { runAgent } from './companion.js';
import { extractPdf } from './pdf.js';

const response = text => ({
  ok:true, status:200,
  json:async()=>({choices:[{message:{role:'assistant',content:text}}]})
});
const questions = [
  ['Explain Artificial Intelligence','general','Artificial Intelligence'],
  ['What is Python?','general','Python'],
  ['Explain DBMS in simple words','general','DBMS'],
  ['Explain recursion with an example','general','recursion'],
  ['What is my attendance?','student','attendance'],
  ['When are my next exams?','student','exams'],
  ['How many assignments are pending?','student','assignments'],
  ['Analyze my academic progress','progress','progress'],
  ['Which subject needs more attention?','progress','subject'],
  ['Help me prepare for my examination','plan','examination'],
  ['Make a study plan for this week','plan','study plan'],
  ['Explain linked lists from my uploaded PDF','document','linked list'],
  ['Summarize my notes','document','Data Structures starter notes'],
  ['What about its time complexity?','document','linked list constant time']
];
test('question workflows and follow-ups through the LLM adapter (mock transport)',async()=>{
  const app=createApp(':memory:');
  try {
    for(const [question,intent,search] of questions) {
      const calls=[];
      const fetcher=async(url,opts)=>{
        assert.match(url,/\/v1\/chat\/completions$/);
        assert.equal(opts.headers.Authorization,undefined);
        const payload=JSON.parse(opts.body);calls.push(payload);
        if(payload.response_format) return response(JSON.stringify({intent,search_query:search}));
        return response('Transport test response');
      };
      const history=[{role:'user',text:'Explain linked lists'},{role:'assistant',text:'Linked lists contain nodes.'}];
      const result=await runAgent(question,app.state(),history,{fetcher});
      assert.equal(result.intent,intent,question);
      assert.match(result.answer,/Transport test response/,question);
      assert.ok(calls.length>=1 && calls.length<=2,question);
      const last=calls.at(-1);
      assert.deepEqual(last.messages[1],{role:'user',content:'Explain linked lists'});
      const context=JSON.parse(last.messages.at(-1).content).context;
      if(intent==='general') assert.deepEqual(context,{});
      if(intent==='student') assert.ok(Object.keys(context).length>1);
      if(intent==='progress') assert.ok(context.profile);
      if(intent==='plan') assert.ok(result.plan.sessions.length && context.proposal);
      if(intent==='document') assert.ok(context.passages.length && result.sources.length);
    }
  } finally { app.db.close(); }
});
test('unavailable service and missing model produce visible notices',async()=>{
  const app=createApp(':memory:');
  try {
    let r=await runAgent('What is Python?',app.state(),[],{fetcher:async()=>{throw Error('offline');}});
    assert.match(r.notice,/Ollama could not be reached/);
    assert.match(r.answer,/unavailable/);
    for(const status of [404,500,503]){
      r=await runAgent('What is Python?',app.state(),[],{fetcher:async()=>({ok:false,status})});
      assert.ok(r.notice);assert.equal(r.mode,'Local tools');
    }
  } finally { app.db.close(); }
});
test('PDF text can ground a document question (mock LLM)',async()=>{
  const stream='BT /F1 12 Tf 50 750 Td (A mutex permits one owner at a time.) Tj ET';
  const objects=[
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    '<< /Length '+stream.length+' >>\nstream\n'+stream+'\nendstream'
  ];
  let pdf='%PDF-1.4\n', offsets=[0];
  for(let i=0;i<objects.length;i++){offsets.push(pdf.length);pdf+=(i+1)+' 0 obj\n'+objects[i]+'\nendobj\n';}
  const xref=pdf.length;
  pdf+='xref\n0 6\n0000000000 65535 f \n'+offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('');
  pdf+='trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF';
  const content=await extractPdf(Buffer.from(pdf));
  assert.match(content,/mutex/);
  const app=createApp(':memory:');
  try{
    const c=app.state();c.materials.push({title:'Concurrency.pdf',content});
    const fetcher=async(_url,opts)=>{
      const p=JSON.parse(opts.body);
      if(p.response_format) return response(JSON.stringify({intent:'document',search_query:'mutex'}));
      const context=JSON.parse(p.messages.at(-1).content).context;
      assert.ok(context.passages.some(x=>x.title==='Concurrency.pdf' && x.text.includes('mutex')));
      return response('A mutex has one owner.');
    };
    const r=await runAgent('Explain mutex from my PDF',c,[],{fetcher});
    assert.match(r.answer,/Concurrency\.pdf/);
  }finally{ app.db.close(); }
});
test('short document names scope retrieval and support overviews',async()=>{
  const app=createApp(':memory:');
  try{
    const c=app.state();
    c.materials=[
      {title:'Other.pdf',content:'HTTP is mentioned in an unrelated document.'},
      {title:'CN',content:'Computer networks introduction. '.repeat(1500)+'HTTP is an application layer protocol.'}
    ];
    const fetcher=async(_url,opts)=>{
      const p=JSON.parse(opts.body), input=JSON.parse(p.messages.at(-1).content);
      assert.ok(input.context.passages.every(x=>x.title==='CN'));
      return response('Grounded response');
    };
    const topic=await runAgent('Explain HTTP in the CN document',c,[],{fetcher});
    assert.match(topic.answer,/CN · passage/);
    const overview=await runAgent('Explain the CN document',c,[],{fetcher});
    assert.match(overview.answer,/CN · passage/);
    const missing=await runAgent('Explain zylophonium in the CN document',c,[],{fetcher});
    assert.match(missing.answer,/could not find matching evidence/);
  }finally{app.db.close();}
});
