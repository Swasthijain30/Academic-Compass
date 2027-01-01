const $=s=>document.querySelector(s);
const paths={
 compass:'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20z M16.5 7.5l-3 6-6 3 3-6z',
 grid:'M3 3h8v8H3z M13 3h8v8h-8z M3 13h8v8H3z M13 13h8v8h-8z',
 spark:'M12 2l2.4 7.6L22 12l-7.6 2.4L12 22l-2.4-7.6L2 12l7.6-2.4z',
 calendar:'M4 5h16v16H4z M8 2v6 M16 2v6 M4 10h16',
 book:'M3 5c4-2 7-1 9 1 2-2 5-3 9-1v14c-4-2-7-1-9 1-2-2-5-3-9-1z M12 6v14',
 check:'M4 12l5 5L20 6',
 clipboard:'M8 5H5v16h14V5h-3 M9 3h6v4H9z M8 12h8 M8 16h6',
 chart:'M3 20h18 M6 16v-5 M12 16V5 M18 16V8',
 attendance:'M12 22s8-5 8-12a8 8 0 0 0-16 0c0 7 8 12 8 12z M9 10l2 2 4-4',
 user:'M12 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8z M4 21c0-5 3-8 8-8s8 3 8 8',
 clock:'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20z M12 6v6l4 2',
 arrow:'M4 12h15 M14 7l5 5-5 5',
 alert:'M12 3l10 18H2z M12 9v5 M12 17h.01',
 bulb:'M9 18h6 M10 21h4 M8 15c-6-5-3-13 4-13s10 8 4 13l-1 2H9z',
 plus:'M12 4v16 M4 12h16',
 file:'M5 2h9l5 5v15H5z M14 2v6h5 M8 12h8 M8 16h8',
 target:'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20z M12 6a6 6 0 1 0 0 12 6 6 0 0 0 0-12z M12 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4z'
};
const icon=n=>'<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">'+(paths[n]||paths.spark).split(' M').map((p,i)=>'<path d="'+(i?'M':'')+p+'"/>').join('')+'</svg>';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const key=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')};
const dateLabel=s=>s?new Date(s+'T12:00:00').toLocaleDateString(undefined,{month:'short',day:'numeric'}):'';
const nav=[['Overview','grid'],['AI Companion','spark'],['Study planner','calendar'],['Study materials','book'],['Attendance','attendance'],['Exams & tasks','clipboard'],['Performance','chart'],['Student profile','user']];
let data, page='Overview', messages=[], draft=null, editing=null, waiting=false;
const subject=id=>data.subjects.find(s=>s.id===Number(id))?.name||'Unknown subject';
const initials=n=>n.trim().split(/\s+/).slice(0,2).map(s=>s[0]?.toUpperCase()||'').join('');
async function api(path,method='GET',body){
  const r=await fetch('/api/'+path,{method,headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined});
  const v=await r.json();if(!r.ok)throw Error(v.error||'Request failed');return v;
}
let timer;
function toast(s){const el=$('#toast');el.textContent=s;el.style.display='block';clearTimeout(timer);timer=setTimeout(()=>el.style.display='none',3500);}
function navigate(p){page=p;$('#sidebar').classList.remove('open');render();window.scrollTo(0,0);}
function heading(title,sub,action=''){return '<div class="page-heading"><div><div class="eyebrow">Student workspace</div><h1>'+esc(title)+'</h1><p>'+esc(sub)+'</p></div>'+action+'</div>';}
const button=(label,action,ic='plus',extra='')=>'<button class="primary" data-action="'+action+'" '+extra+'>'+icon(ic)+esc(label)+'</button>';
const textButton=(label,action)=>'<button class="text-btn" data-action="'+action+'">'+esc(label)+' →</button>';
const empty=t=>'<p class="empty">'+esc(t)+'</p>';
const progress=p=>'<div class="progress"><span style="width:'+Math.max(0,Math.min(100,p))+'%"></span></div>';
function heroArt(){
  return `<svg class="hero-art" viewBox="0 0 340 220" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
  <defs><pattern id="dots" width="15" height="15" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1" fill="#b7e8ce" opacity=".35"/></pattern><linearGradient id="needle" x1="0" x2="1" y1="0" y2="1"><stop stop-color="#e3f6c5"/><stop offset="1" stop-color="#73d6ad"/></linearGradient></defs>
  <rect width="340" height="220" fill="url(#dots)"/>
  <g fill="none" stroke="#9ad9bd" opacity=".48"><ellipse cx="182" cy="110" rx="133" ry="75" transform="rotate(-25 182 110)"/><ellipse cx="182" cy="110" rx="112" ry="96" transform="rotate(25 182 110)" stroke-dasharray="3 5"/><circle cx="182" cy="110" r="82"/><circle cx="182" cy="110" r="69"/><path d="M182 19v182 M91 110h182"/></g>
  <g transform="translate(182 110)" stroke="#b9e8c9" stroke-width="1.3">${Array.from({length:32},(_,i)=>'<path d="M0 -73v'+(i%4===0?9:4)+'" transform="rotate('+i*11.25+')"/>').join('')}</g>
  <g transform="translate(182 110) rotate(27)"><path d="M0 -62L16 0 0 62 -16 0z" fill="#123f3c" stroke="#b7e9ca" stroke-width="1.5"/><path d="M0 -62L16 0 0 0z" fill="url(#needle)"/><path d="M0 -62L-16 0 0 0z" fill="#83d2ae"/><path d="M0 62L-16 0 0 0z" fill="#4a9e86"/><circle r="5" fill="#e2f7d5"/></g>
  <g fill="#c5f1d2"><circle cx="69" cy="146" r="4"/><circle cx="276" cy="62" r="4"/><path d="M54 48v14m-7-7h14 M291 158v12m-6-6h12" stroke="#c5f1d2" stroke-width="2"/></g></svg>`;
}
function metric(label,value,note,ic,color=''){return '<div class="metric"><div class="metric-top"><span>'+esc(label)+'</span><span class="metric-icon '+color+'">'+icon(ic)+'</span></div><strong>'+esc(value)+'</strong><small>'+esc(note)+'</small></div>';}
function attendancePct(){return data.attendance.length?Math.round(100*data.attendance.filter(a=>a.present).length/data.attendance.length):null;}
function dashboard(){
  const pending=data.tasks.filter(t=>!t.done), exams=data.exams.filter(e=>e.due>=key()).sort((a,b)=>a.due.localeCompare(b.due));
  const day=new Date().getDay(), classes=data.classes.filter(c=>c.weekday===day).sort((a,b)=>a.time.localeCompare(b.time));
  const completed=data.sessions.filter(s=>s.done).length, pct=attendancePct();
  const rows=[...classes.map(c=>({title:subject(c.subject_id),meta:'Class · '+c.time,ic:'book',tag:'Today'})),...data.sessions.filter(s=>s.day===key()&&!s.done).map(s=>({title:s.title,meta:'Study · '+s.minutes+' min',ic:'clock',tag:'Today'})),...pending.slice().sort((a,b)=>a.due.localeCompare(b.due)).slice(0,3).map(t=>({title:t.title,meta:subject(t.subject_id)+' · '+t.minutes+' min',ic:'clipboard',tag:t.due<key()?'Overdue':dateLabel(t.due)}))];
  const insightRows=data.insights.filter(i=>i.type!=='progress').slice(0,4);
  return heading('Academic overview','Welcome back, '+data.profile.name.split(' ')[0]+'. Here is your academic workspace at a glance.')+
    '<section class="hero"><div class="hero-copy"><div class="eyebrow">'+icon('spark')+' Academic intelligence</div><h2>Find your study direction.</h2><p>Let your academic companion balance deadlines, exams and available study time into a practical plan.</p><button class="light-btn" data-action="draft">'+icon('spark')+' Generate study plan '+icon('arrow')+'</button></div>'+heroArt()+'</section>'+
    '<div class="metrics">'+metric('Pending tasks',pending.length,'Assignments to complete','clipboard','amber')+metric('Upcoming exams',exams.length,'Scheduled examinations','calendar','blue')+metric('Attendance',pct===null?'—':pct+'%','Across recorded classes','attendance')+metric('Study progress',data.sessions.length?Math.round(100*completed/data.sessions.length)+'%':'—',completed+' sessions completed','chart','purple')+'</div>'+
    '<div class="columns"><section class="panel"><div class="panel-head"><h2>Schedule & deadlines</h2>'+textButton('View all','go:Exams & tasks')+'</div>'+
    (rows.length?rows.map(r=>'<div class="row"><span class="round-icon">'+icon(r.ic)+'</span><div class="row-main"><strong>'+esc(r.title)+'</strong><small>'+esc(r.meta)+'</small></div><span class="tag">'+esc(r.tag)+'</span></div>').join(''):empty('No classes or pending tasks recorded.'))+
    (exams.length?'<div class="section-title"><h3>Next examination</h3></div><div class="row"><span class="round-icon blue">'+icon('target')+'</span><div class="row-main"><strong>'+esc(exams[0].title)+'</strong><small>'+esc(subject(exams[0].subject_id))+'</small></div><span class="tag warn">'+dateLabel(exams[0].due)+'</span></div>':'')+
    '</section><section class="panel"><div class="panel-head"><h2>Academic insights</h2><span class="round-icon">'+icon('bulb')+'</span></div>'+
    insightRows.map(i=>'<div class="insight"><span class="round-icon '+(i.type==='deadline'?'amber':'')+'">'+icon(i.type==='deadline'?'clock':i.type==='attendance'?'attendance':'bulb')+'</span><div><strong>'+esc(i.type[0].toUpperCase()+i.type.slice(1))+'</strong><p>'+esc(i.text)+'</p></div></div>').join('')+
    '<button class="text-btn" data-action="go:AI Companion">Ask your companion →</button></section></div>';
}
function record(title,detail,table,id,extra=''){
  return '<div class="record-card"><div class="record-top"><div><h3>'+esc(title)+'</h3><p>'+esc(detail)+'</p></div><div class="record-actions">'+extra+
  '<button class="secondary" data-action="edit:'+table+':'+id+'">Edit</button><button class="danger" data-action="delete:'+table+':'+id+'">Delete</button></div></div></div>';
}
function records(table,fn){return data[table].length?data[table].map(fn).join(''):empty('No records yet. Add one to get started.');}
function section(title,table,fn){return '<section class="panel"><div class="panel-head"><h2>'+esc(title)+'</h2>'+button('Add','add:'+table)+'</div>'+records(table,fn)+'</section>';}
function tasksPage(){
  return heading('Exams & tasks','Manage deadlines and estimated preparation time.')+
    section('Assignments','tasks',t=>record(t.title,subject(t.subject_id)+' · Due '+dateLabel(t.due)+' · '+t.minutes+' min · '+(t.done?'Completed':'Pending'),'tasks',t.id,'<button class="secondary" data-action="toggle:tasks:'+t.id+'">'+(t.done?'Reopen':'Complete')+'</button>'))+
    section('Examinations','exams',e=>record(e.title,subject(e.subject_id)+' · '+dateLabel(e.due)+' · '+e.minutes+' min prep','exams',e.id));
}
function plannerPage(){
  const sessions=data.sessions.slice().sort((a,b)=>a.day.localeCompare(b.day));
  return heading('Study planner','Review saved sessions and adapt your plan as work changes.',button('Generate plan','draft','spark'))+
    '<section class="panel"><div class="panel-head"><h2>Saved study sessions</h2><span class="tag">'+data.profile.minutes+' min / day</span></div>'+
    (sessions.length?sessions.map(s=>'<div class="row"><span class="round-icon">'+icon(s.done?'check':'clock')+'</span><div class="row-main"><strong>'+esc(s.title)+'</strong><small>'+dateLabel(s.day)+' · '+esc(subject(s.subject_id))+' · '+s.minutes+' min · '+esc(s.kind)+'</small></div><button class="secondary" data-action="toggle:sessions:'+s.id+'">'+(s.done?'Undo':'Complete')+'</button></div>').join(''):empty('Generate and approve a plan to save sessions.'))+'</section>';
}
function materialsPage(){
  return heading('Study materials','Upload text or PDF notes and explore their contents.',button('Upload material','upload','file'))+
    '<input hidden id="fileInput" type="file" accept=".pdf,.txt,.md"><section class="panel"><h2>Material library</h2>'+
    records('materials',m=>record(m.title,m.content.length+' characters · Text available for retrieval','materials',m.id,'<button class="secondary" data-action="summary:'+m.id+'">Summarize</button>'))+
    '<button class="text-btn" data-action="go:AI Companion">Ask about your materials →</button></section><p class="subtle">PDFs must contain selectable text. Files are limited to 5 MB.</p>';
}
function attendancePage(){
  return heading('Attendance','Track class presence and estimate the impact of the next class.')+
    '<section class="panel"><h2>Subject attendance</h2>'+data.subjects.map(s=>{
      const a=data.attendance.filter(x=>x.subject_id===s.id),n=a.filter(x=>x.present).length,p=a.length?Math.round(n*100/a.length):0;
      return '<div class="chart-row"><span>'+esc(s.name)+'</span>'+progress(p)+'<strong>'+(a.length?p+'%':'—')+'</strong></div><p class="subtle">Next class present '+Math.round((n+1)*100/(a.length+1))+'% · absent '+Math.round(n*100/(a.length+1))+'%</p>';
    }).join('')+'</section>'+section('Attendance records','attendance',a=>record(subject(a.subject_id),dateLabel(a.day)+' · '+(a.present?'Present':'Absent'),'attendance',a.id));
}
function performancePage(){
  return heading('Academic performance','Compare recorded marks and review areas needing attention.')+
    '<section class="panel"><h2>Latest scores</h2>'+data.subjects.map(s=>{
      const m=data.marks.filter(x=>x.subject_id===s.id).at(-1);const p=m?Math.round(100*m.score/m.total):0;
      return '<div class="chart-row"><span>'+esc(s.name)+'</span>'+progress(p)+'<strong>'+(m?p+'%':'—')+'</strong></div>';
    }).join('')+'</section>'+section('Mark history','marks',m=>record(subject(m.subject_id),dateLabel(m.day)+' · '+m.score+'/'+m.total+' · '+Math.round(m.score*100/m.total)+'%','marks',m.id));
}
function profilePage(){
  const p=data.profile;
  return heading('Student profile','Manage your academic context and study preferences.',button('Edit profile','profile','user'))+
    '<section class="panel"><h2>'+esc(p.name)+'</h2><p class="subtle">'+esc(p.minutes)+' minutes of study per day</p><p><strong>Goals</strong> · '+esc(p.goals||'None')+'</p><p><strong>Preferences</strong> · '+esc(p.preference||'None')+'</p></section>'+
    section('Subjects','subjects',s=>record(s.name,'Difficulty '+s.difficulty+'/5','subjects',s.id))+
    section('Weekly timetable','classes',c=>record(subject(c.subject_id),['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'][c.weekday]+' · '+c.time,'classes',c.id));
}
function chatPage(){
  return heading('AI Academic Companion','Ask a general question, discuss your progress, or explore your study materials.')+
    '<section class="panel"><div class="panel-head"><h2>Companion session</h2><span class="tag">Ollama · '+esc(data.llmModel||'qwen3:1.7b')+'</span></div>'+
    '<div class="chat-log" id="chatLog"><div class="bubble">Ask me to explain a topic, review your academic records, draft a study plan, or answer questions from your uploaded materials. Plans are saved only after you approve them.</div>'+
    messages.map(m=>m.role==='user'?'<div class="bubble user">'+esc(m.text)+'</div>':
      '<div class="bubble">'+esc(m.text)+(m.notice?'<p class="error">'+esc(m.notice)+'</p>':'')+'<details class="trace"><summary>'+esc(m.mode||'Agent')+' · Tool activity</summary>'+m.trace.map(t=>'<div>• '+esc(t)+'</div>').join('')+'</details>'+
      (m.draftId?'<button class="primary" data-action="review:'+m.draftId+'">Review plan</button>':'')+'</div>').join('')+
    (waiting?'<div class="bubble">Thinking…</div>':'')+'</div><div class="suggestions"><button data-action="ask:Make a study plan">Make a study plan</button><button data-action="ask:Review my academic insights">Review insights</button><button data-action="ask:Summarize my notes">Summarize notes</button></div>'+
    '<form class="chat-form" id="chatForm"><input id="question" maxlength="1000" required placeholder="Ask the companion…" aria-label="Ask the companion" '+(waiting?'disabled':'')+'><button class="primary" '+(waiting?'disabled':'')+'>Send '+icon('arrow')+'</button></form></section>';
}
function render(){
  if(!data)return;
  $('#navigation').innerHTML=nav.map(([n,i])=>'<button class="nav-item '+(page===n?'active':'')+'" data-action="go:'+esc(n)+'" '+(page===n?'aria-current="page"':'')+'>'+icon(i)+esc(n)+'</button>').join('');
  $('#crumb').textContent=page;$('#today').textContent=new Date().toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'});
  $('#profileButton').textContent=initials(data.profile.name);
  $('#sideProfile').innerHTML='<span class="avatar">'+esc(initials(data.profile.name))+'</span><span><strong>'+esc(data.profile.name)+'</strong><small>Student profile</small></span>';
  const views={'Overview':dashboard,'AI Companion':chatPage,'Study planner':plannerPage,'Study materials':materialsPage,'Attendance':attendancePage,'Exams & tasks':tasksPage,'Performance':performancePage,'Student profile':profilePage};
  $('#main').innerHTML=views[page]();
  if(page==='AI Companion') $('#chatLog').scrollTop=$('#chatLog').scrollHeight;
}
const configs={
  subjects:[['name','Subject name','text'],['difficulty','Difficulty (1–5)','number',1,5]],
  tasks:[['title','Assignment','text'],['subject_id','Subject','subject'],['due','Due date','date'],['minutes','Estimated minutes','number',1,1440],['done','Completed','checkbox']],
  exams:[['title','Exam name','text'],['subject_id','Subject','subject'],['due','Exam date','date'],['minutes','Preparation minutes','number',1,1440]],
  attendance:[['subject_id','Subject','subject'],['day','Class date','date'],['present','Present','checkbox']],
  marks:[['subject_id','Subject','subject'],['day','Assessment date','date'],['score','Score','number',0,10000],['total','Maximum score','number',1,10000]],
  classes:[['subject_id','Subject','subject'],['weekday','Weekday','weekday'],['time','Class time','time']],
  materials:[['title','Material title','text'],['content','Material text','textarea']],
  profile:[['name','Student name','text'],['minutes','Daily study minutes','number',15,720],['goals','Academic goals','textarea'],['preference','Study preferences','textarea']]
};
function openEditor(table,id){
  const current=table==='profile'?data.profile:(data[table].find(x=>x.id===Number(id))||{});
  editing={table,id};
  $('#dialogTitle').textContent=(id||table==='profile'?'Edit ':'Add ')+(table==='profile'?'student profile':table);
  $('#formError').textContent='';
  $('#formFields').innerHTML=configs[table].map(([k,label,type,min,max])=>{
    const v=current[k]??(type==='date'?key():type==='number'?(k==='difficulty'?3:k==='minutes'?45:k==='total'?100:min):type==='checkbox'?true:type==='time'?'09:00':'');
    let control;
    if(type==='subject'||type==='weekday'){
      const opts=type==='subject'?data.subjects.map(s=>[s.id,s.name]):['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'].map((s,i)=>[i,s]);
      control='<select name="'+k+'" required>'+opts.map(([a,b])=>'<option value="'+a+'" '+(String(a)===String(v)?'selected':'')+'>'+esc(b)+'</option>').join('')+'</select>';
    }else if(type==='textarea') control='<textarea name="'+k+'" maxlength="'+(k==='content'?1000000:250)+'">'+esc(v)+'</textarea>';
    else if(type==='checkbox') control='<input name="'+k+'" type="checkbox" '+(v?'checked':'')+'>';
    else control='<input name="'+k+'" type="'+type+'" value="'+esc(v)+'" '+(min!==undefined?'min="'+min+'" max="'+max+'" step="any"':'')+' '+(type==='text'?'maxlength="250"':'')+' required>';
    return '<label class="field">'+esc(label)+control+'</label>';
  }).join('');
  $('#editor').showModal();
}
async function sendQuestion(q){
  if(!q.trim()||waiting)return;
  if(page!=='AI Companion')navigate('AI Companion');
  const history=messages.slice(-12).map(m=>({role:m.role==='user'?'user':'assistant',text:m.text}));
  waiting=true;messages.push({role:'user',text:q});render();
  try{
    const r=await api('agent','POST',{question:q,history});
    if(r.draftId) drafts.set(r.draftId,r.plan);
    messages.push({role:'agent',text:r.answer,trace:r.trace,mode:r.mode,notice:r.notice,draftId:r.draftId});
    waiting=false;render();
    if(r.draftId && page==='AI Companion') showPlan(r.draftId);
  }catch(e){
    messages.push({role:'agent',text:'The request failed.',notice:e.message,trace:[],mode:'Request error'});
    toast(e.message);
  }finally{waiting=false;render();}
}
const drafts=new Map();
function showPlan(id){
  const plan=drafts.get(id);if(!plan){toast('Generate a new plan.');return;}
  draft=id;
  $('#dialogTitle').textContent='Review study plan';
  $('#formFields').innerHTML='<p class="subtle">Approving replaces future incomplete sessions. Completed sessions are preserved.</p>'+
    (plan.sessions.length?plan.sessions.map(s=>'<div class="row"><div class="row-main"><strong>'+esc(s.title)+'</strong><small>'+dateLabel(s.day)+' · '+esc(subject(s.subject_id))+' · '+s.minutes+' min</small></div></div>').join(''):empty('No sessions can be allocated.'))+
    (plan.warnings.length?'<p class="error">'+esc(plan.warnings.join(' '))+'</p>':'')+
    '<details class="trace"><summary>Planning priorities</summary>'+plan.rationale.map(s=>'<div>'+esc(s)+'</div>').join('')+'</details>';
  editing={table:'approve',id};$('#formError').textContent='';
  $('#editForm button[type=submit]').textContent='Approve and save';
  $('#editor').showModal();
}
function closeEditor(){$('#editor').close();editing=null;$('#editForm button[type=submit]').textContent='Save changes';}
$('#closeDialog').onclick=closeEditor;$('#cancelDialog').onclick=closeEditor;
$('#editor').addEventListener('cancel',()=>{editing=null;$('#editForm button[type=submit]').textContent='Save changes';});
$('#editForm').addEventListener('submit',async e=>{
  e.preventDefault();if(!editing)return;
  const {table,id}=editing;
  try{
    if(table==='approve'){
      data=await api('approve','POST',{id});drafts.delete(id);
    }else{
      const obj={};
      for(const [k,,type] of configs[table]){
        const el=$('#editForm').elements.namedItem(k);
        obj[k]=type==='checkbox'?el.checked:['number','subject','weekday'].includes(type)?Number(el.value):el.value;
      }
      data=await api(table==='profile'?'profile':table+(id?'/'+id:''),table==='profile'||id?'PUT':'POST',obj);
    }
    closeEditor();render();toast('Changes saved.');
  }catch(err){$('#formError').textContent=err.message;}
});
document.addEventListener('click',async e=>{
  const el=e.target.closest('[data-action]');if(!el)return;
  const [action,table,id]=el.dataset.action.split(':');
  try{
    if(action==='go')navigate(table);
    else if(action==='add'||action==='edit')openEditor(table,id);
    else if(action==='profile')openEditor('profile');
    else if(action==='delete'){
      if(confirm('Delete this record?')){data=await api(table+'/'+id,'DELETE');render();toast('Record deleted.');}
    }else if(action==='toggle'){
      const row=data[table].find(x=>x.id===Number(id));
      data=await api(table+'/'+id,'PUT',{done:!row.done});render();toast('Progress updated.');
    }else if(action==='draft')await sendQuestion('Generate a study plan');
    else if(action==='review')showPlan(table);
    else if(action==='ask')await sendQuestion(table);
    else if(action==='upload')$('#fileInput').click();
    else if(action==='summary'){
      const r=await api('materials/'+table+'/summary');
      messages.push({role:'agent',mode:'Material tool',trace:['Extracted key terms and opening passages'],text:r.excerpts.join('\n')+'\nTopics: '+r.topics.join(', ')});
      navigate('AI Companion');
    }
  }catch(err){toast(err.message);}
});
document.addEventListener('submit',e=>{
  if(e.target.id==='chatForm'){e.preventDefault();sendQuestion($('#question').value);}
});
document.addEventListener('change',async e=>{
  if(e.target.id!=='fileInput'||!e.target.files[0])return;
  const f=e.target.files[0];
  try{
    if(f.size>5000000)throw Error('Choose a file up to 5 MB.');
    const b64=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result).split(',')[1]);r.onerror=reject;r.readAsDataURL(f);});
    data=await api('upload','POST',{title:f.name,data:b64});render();toast('Material uploaded.');
  }catch(err){toast(err.message||'Could not read file.');e.target.value='';}
});
$('#brandMark').innerHTML=icon('compass');
$('#profileButton').onclick=$('#sideProfile').onclick=()=>navigate('Student profile');
$('#menuButton').onclick=()=>$('#sidebar').classList.toggle('open');
try{data=await api('state');render();}catch(e){$('#main').textContent='Unable to load workspace: '+e.message;}
