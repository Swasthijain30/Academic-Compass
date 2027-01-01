import { createApp } from './server.js';
import { runAgent } from './companion.js';

const app=createApp();
const cases=[
  ['Explain artificial intelligence in simple words','general'],
  ['What is Python?','general'],
  ['Explain DBMS with an example','general'],
  ['What is my attendance by subject?','student'],
  ['Analyze my academic progress','progress'],
  ['Make a study plan for my upcoming exams','plan'],
  ['Summarize my uploaded document '+(app.state().materials[0]?.title||'notes'),'document']
];
const serverMode=process.argv.includes('--server');
const selected=process.argv.slice(2).filter(x=>x!=='--server').map(Number);
let failures=0;
try{
  for(const [index,[question,expected]] of cases.entries()){
    if(selected.length && !selected.includes(index+1))continue;
    let r;
    if(serverMode){
      const response=await fetch('http://127.0.0.1:3000/api/agent',{
        method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({question,history:[]})
      });
      if(!response.ok)throw Error('Academic Compass returned HTTP '+response.status);
      r=await response.json();
    }else r=await runAgent(question,app.state());
    const ok=!r.notice && r.mode.startsWith('Ollama') && r.intent===expected;
    console.log(JSON.stringify({question,expected,intent:r.intent,mode:r.mode,notice:r.notice||null,answer:r.answer.slice(0,400),pass:ok}));
    if(!ok)failures++;
  }
}finally{app.db.close();}
process.exitCode=failures?1:0;
