import {stampDay} from './stamp.mjs'
import {createClient} from './vendor/auth.js'
import {day,ranges,safeUrl,hosts} from './core.mjs'
import {startQuiz} from './quiz.mjs?v=stamp7'
const sb=createClient('https://rxzqlopkrlftbkzxrqmd.supabase.co','sb_publishable_bclbp7IfVuBQpzEFB-yJ5w_LhzyO0yo',{auth:{flowType:'pkce',storageKey:'reading-family-v1'}})
const $=s=>document.querySelector(s), all=s=>[...document.querySelectorAll(s)]
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const home=$('#shelf'),article=$('article'),notice=$('#notice'),pop=$('#definition'),board=$('#records')
const paw='<svg class="paw" viewBox="0 0 40 40" aria-hidden="true"><ellipse cx="6" cy="17" rx="4" ry="5.5"/><ellipse cx="15" cy="9" rx="4" ry="6"/><ellipse cx="25" cy="9" rx="4" ry="6"/><ellipse cx="34" cy="17" rx="4" ry="5.5"/><path d="M20 16C14 16 5 27 8 33S16 34 20 34 30 39 32 33 26 16 20 16"/></svg>'
let month=day(new Date()).slice(0,7),issues=[],records={},active=null,chain=Promise.resolve(),sessionId=null,cleanup=()=>{},serial=0
const pending=new Map()
let stampDate=null,returnTimer
function cancelStamp(){
 clearTimeout(returnTimer)
 stampDate=null
}
function completed(id,finishedAt){
 stampDate=day(new Date(finishedAt))
 if(active===null)return
 clearTimeout(returnTimer)
 returnTimer=setTimeout(()=>{
  if(active===id&&stampDate)goHome()
 },2000)
}
const readers=$('#readers')
const names={dad:'아빠',mom:'엄마',child:'연서'}
const newLibrary=()=>({dad:{},mom:{},child:{},kid:{},watch:{}})
let library=newLibrary(),profile='child',parentRole=null,kidId=null,watched=[],generation=0
const profileStore=()=>'reading:selected-reader:v2:'+parentRole
function selectProfile(id){
 profile=id===parentRole?id:'child'
 records=library[profile]
 const next=profile==='child'?parentRole:'child'
 $('#parentLabel').textContent=names[parentRole]
 $('#parentLabel').classList.toggle('selected',profile===parentRole)
 $('#childLabel').classList.toggle('selected',profile==='child')
 readers.setAttribute('aria-label','현재 '+names[profile]+', '+names[next]+'로 전환')
 readers.title=names[next]+'로 전환'
}
readers.onclick=()=>{
 if(!sessionId||!parentRole)return
 const next=profile==='child'?parentRole:'child'
 // A switch must never implicitly open an article in the next person's name.
 cancelStamp();cleanup();cleanup=()=>{};closeWord();serial++
 history.replaceState(null,'',location.pathname)
 selectProfile(next)
 try{localStorage.setItem(profileStore(),next)}catch{}
 route()
}
const dateText=s=>s.split('-').join('. ')
function notify(message,act){
 notice.textContent=message;notice.hidden=!message
 if(act){const b=document.createElement('button');b.textContent='다시 시도';b.onclick=act;notice.append(b)}
}
function reset(){
 cancelStamp();serial++;generation++;cleanup();closeWord();pending.clear();library=newLibrary();readers.hidden=true;parentRole=null;kidId=null;watched=[];$('#parentLabel').hidden=readers.disabled=false;readers.querySelector('svg').removeAttribute('hidden');$('#childLabel').textContent=names.child;readers.removeAttribute('title');home.replaceChildren();article.replaceChildren();records={};issues=[];active=null;sessionId=null
 home.hidden=article.hidden=board.hidden=$('#account').hidden=true;$('#login').hidden=false;notify('')
}
async function leave(){
 try{localStorage.removeItem(profileStore())}catch{}
 reset();$('#google').hidden=false;$('#message').textContent='가족 계정으로 로그인해 주세요.'
 await sb.auth.signOut({scope:'local'});history.replaceState(null,'',location.pathname)
}
$('#logout').onclick=leave
$('#google').onclick=async()=>{
 const redirectTo=new URL('./',location.href).href
 $('#google').disabled=true
 try{
 const {error}=await sb.auth.signInWithOAuth({provider:'google',options:{redirectTo,queryParams:{prompt:'select_account'}}})
 if(error)throw error
 }catch{$('#google').disabled=false;$('#message').textContent='로그인을 시작하지 못했어요. 다시 시도해 주세요.'}
}
$('#retry').onclick=()=>location.reload()
async function init(){
 try{
 const {data,error}=await sb.auth.getSession()
 if(error)throw error
 const failed=new URLSearchParams(location.search).has('error')||location.hash.includes('error=')
 if(location.search||location.hash.includes('error='))history.replaceState(null,'',location.pathname)
 if(!data.session){$('#message').textContent=failed?'로그인이 취소됐어요. 다시 시도해 주세요.':'가족 계정으로 로그인해 주세요.';$('#google').hidden=false;return}
 sessionId=data.session.user.id
 const access=await sb.from('reading_access').select('uid,parent_profile,child').eq('uid',sessionId)
 if(access.error)throw access.error
 if(access.data.length!==1){await leave();$('#message').textContent='등록된 가족 계정으로만 읽을 수 있어요.';return}
 parentRole=access.data[0].parent_profile;kidId=access.data[0].child
 if(kidId){
  // A child's own account reads only as that child.
  const kid=await sb.from('reading_kids').select('name').eq('id',kidId).single()
  if(kid.error)throw kid.error
  names.kid=kid.data.name;profile='kid';records=library.kid
  $('#parentLabel').hidden=readers.disabled=true;readers.querySelector('svg').setAttribute('hidden','')
  $('#childLabel').textContent=names.kid;$('#childLabel').classList.add('selected');readers.setAttribute('aria-label','현재 '+names.kid)
 }else if(parentRole){
  if(!['dad','mom'].includes(parentRole))throw Error('profile')
  let preferred
  try{preferred=localStorage.getItem(profileStore())}catch{}
  selectProfile(preferred)
 }else profile='watch'
 await refresh()
 // An account with neither role may only look at the children it is linked to.
 if(!kidId&&!parentRole&&!watched.length)throw Error('profile')
 readers.hidden=!kidId&&!parentRole
 $('#login').hidden=true;$('#account').hidden=false
 route()
 }catch{reset();$('#message').textContent='신문을 불러오지 못했어요. 연결을 확인해 주세요.';$('#retry').hidden=$('#google').hidden=false}
}
async function refresh(){
 const who=sessionId,version=generation
 const issueRows=sb.from('reading_issues').select('id,title,reported,available,outlet')
 const res=await Promise.all(kidId?[issueRows,sb.from('reading_kid_progress').select('*').eq('child',kidId)]:[issueRows,parentRole?sb.from('reading_progress').select('*'):{data:[]},parentRole?sb.from('reading_parent_progress').select('*').eq('profile',parentRole):{data:[]},sb.from('reading_watch').select('child,reading_kids(name)'),sb.from('reading_kid_progress').select('*')])
 if(!who||who!==sessionId||res.some(r=>r.error))throw Error('load')
 if(version!==generation)return
 issues=res[0].data
 const fresh=newLibrary()
 if(kidId)for(const row of res[1].data){if(row.child===kidId)fresh.kid[row.issue]=row}
 else{
  for(const row of res[1].data)fresh.child[row.issue]=row
  for(const row of res[2].data)if(row.profile===parentRole)fresh[parentRole][row.issue]=row
  watched=res[3].data.map(w=>({name:w.reading_kids.name,records:Object.fromEntries(res[4].data.filter(r=>r.child===w.child).map(r=>[r.issue,r]))}))
 }
 for(const {reader,id} of pending.values())fresh[reader][id]=library[reader][id]
 library=fresh;records=library[profile]
}
function queue(id,state,reader=profile){
 if(kidId?reader!=='kid':reader!=='child'&&reader!==parentRole)return
 const who=sessionId,copy=structuredClone(state),key=reader+':'+id
 const job={reader,id,state:copy}
 generation++
 library[reader][id]={...library[reader][id],issue:id,state:copy}
 pending.set(key,job)
 async function save(){
 if(sessionId!==who||pending.get(key)!==job)return
 try{
 const child=reader==='child',kid=reader==='kid'
 const payload={issue:id,state:copy}
 if(kid)payload.child=kidId;else if(!child)payload.profile=reader
 const {data,error}=await sb.from(kid?'reading_kid_progress':child?'reading_progress':'reading_parent_progress')
   .upsert(payload,{onConflict:kid?'child,issue':child?'issue':'profile,issue'}).select().single()
 if(error)throw error
 if(who!==sessionId||pending.get(key)!==job)return
 pending.delete(key);generation++;library[reader][id]=data
 if(!pending.size)notify('')
 if(reader!==profile)return
 if(copy.step===2&&data.finished_at&&(active===null||active===id))completed(id,data.finished_at)
 if(active===null)renderShelf()
 }catch{if(sessionId===who&&pending.get(key)===job)notify('아직 저장하지 못했어요. 창을 닫기 전에 다시 시도해 주세요.',retry)}
 }
 chain=chain.then(save,save)
}
function retry(){for(const job of [...pending.values()])queue(job.id,job.state,job.reader)}
window.addEventListener('online',retry)
window.addEventListener('beforeunload',e=>{if(pending.size){e.preventDefault();e.returnValue=true}})
sb.auth.onAuthStateChange((event,s)=>{if(sessionId&&(event==='SIGNED_OUT'||s?.user.id!==sessionId)){reset();location.reload()}})
function calendarCells(ym,stamps){
 const today=day(new Date()),[year,m]=ym.split('-').map(Number)
 const start=new Date(year,m-1,1).getDay(),days=new Date(year,m,0).getDate()
 let calendar=[...'일월화수목금토'].map(x=>'<strong>'+x+'</strong>').join('')
 for(let i=0;i<Math.ceil((start+days)/7)*7;i++){
 const n=i-start+1,d=ym+'-'+String(n).padStart(2,'0'),mark=stamps.has(d)
 calendar+=n>0&&n<=days?'<span data-date="'+d+'" aria-label="'+n+'일'+(mark?' 출석':'')+'" class="'+(d===today?'today ':'')+(mark?'marked':'')+'">'+n+(mark?paw:'')+'</span>':'<span></span>'
 }
 return calendar
}
function renderShelf(){
 const landing=stampDate
 cancelStamp()
 if(landing)month=landing.slice(0,7)
 const today=day(new Date()),[year,m]=month.split('-').map(Number)
 const done=Object.values(records).filter(r=>r.finished_at).map(r=>day(new Date(r.finished_at))).filter(d=>d.startsWith(month)),stamps=new Set(done)
 const calendar=calendarCells(month,stamps)
 const list=[...issues].sort((a,b)=>Number(!!records[a.id]?.finished_at)-Number(!!records[b.id]?.finished_at)||b.reported.localeCompare(a.reported)||b.id-a.id)
 home.innerHTML=`<div class="attendance"><div class="month row between"><div><div class="row"><button id="prev" aria-label="이전 달">‹</button><h2>${year}년 ${m}월 출석부</h2><button id="next" aria-label="다음 달" ${month>=today.slice(0,7)?'disabled':''}>›</button></div>
 <div class="meta">출석 <b>${stamps.size}일</b>　읽은 기사 <b>${done.length}편</b></div></div><i class="cat" aria-label="도장 찍는 훈제"></i></div>
 <div class="calendar">${calendar}</div></div><div class="listhead"><h2>우리 집 기사 목록</h2><i class="cat wave" aria-label="신문을 든 연어"></i></div>`+
 (list.map(r=>{const v=records[r.id],done=v?.finished_at;return `<button class="entry ${done?'done':''}" data-id="${r.id}"><span class="status">${done?'읽음':v?'읽는 중':'안 읽음'}</span><span><b>${escape(r.title)}</b><small>${escape(r.outlet)} · ${dateText(r.reported)}</small></span><span class="arrow">›</span></button>`}).join('')||'<p class="empty">첫 신문을 기다리고 있어요.</p>')
 const shift=n=>{month=day(new Date(Date.UTC(year,m-1+n,1))).slice(0,7);renderShelf()}
 $('#prev').onclick=()=>shift(-1);$('#next').onclick=()=>shift(1)
 all('.entry').forEach(b=>b.onclick=()=>location.hash='read/'+b.dataset.id)
 if(landing)stampDay(home,landing)
}
let term=null,locked=false,timer
function closeWord(){clearTimeout(timer);term?.setAttribute('aria-expanded','false');term=null;locked=false;pop.hidden=true;pop.replaceChildren()}
function place(){
 if(!term)return
 const r=term.getBoundingClientRect(),w=pop.offsetWidth,h=pop.offsetHeight
 if(r.top>innerHeight||r.bottom<0)return closeWord()
 pop.style.left=Math.max(12,Math.min(innerWidth-w-12,r.left+r.width/2-w/2))+'px'
 pop.style.top=Math.max(8,r.bottom+h+18<innerHeight?r.bottom+9:r.top-h-9)+'px'
}
function showWord(el,t,lock){
 closeWord();term=el;locked=lock;el.setAttribute('aria-expanded','true')
 pop.innerHTML='<div class="row"><i class="cat book"></i><b>'+escape(t.word)+'</b><button aria-label="닫기">×</button></div>'+escape(t.meaning)
 pop.querySelector('button').onclick=()=>{el.focus({preventScroll:true});closeWord()};pop.hidden=false;place()
}
function delay(){if(!locked){clearTimeout(timer);timer=setTimeout(closeWord,240)}}
pop.onpointerenter=()=>clearTimeout(timer);pop.onpointerleave=delay
document.addEventListener('pointerdown',e=>{if(!pop.contains(e.target)&&!e.target.closest('.word'))closeWord()})
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeWord()})
window.addEventListener('resize',place);window.addEventListener('scroll',place,{passive:true})
function renderBody(story,d){
 d.paragraphs.forEach((txt,i)=>{
 let cursor=0;const p=document.createElement('p')
 for(const t of ranges(d,i)){
 p.append(txt.slice(cursor,t.start));const b=document.createElement('button');b.className='word';b.textContent=t.word;b.setAttribute('aria-controls','definition');b.setAttribute('aria-expanded','false')
 b.onpointerenter=e=>{if(e.pointerType==='mouse'&&!locked)showWord(b,t,false)}
 b.onpointerleave=delay;b.onclick=()=>{if(term===b&&locked)closeWord();else showWord(b,t,true)}
 p.append(b);cursor=t.end
 }
 p.append(txt.slice(cursor));story.append(p)
 })
}
function showArticle(r){
 const d=r.data,rec=records[r.id],state=structuredClone(rec?.state||{step:0,p:0,answers:[]})
 article.innerHTML=`<div class="tools"><button id="size">글자 크게</button></div><h1>${escape(r.title)}</h1>
 <div class="byline"><span>${escape(r.outlet)}${d.author?' · '+escape(d.author):''}　${dateText(r.reported)}</span></div>
 <div class="story"></div><section class="related" hidden></section><section class="quiz" id="quiz"></section>`
 const story=$('.story')
 renderBody(story,d)
 $('#size').onclick=()=>{
  const big=story.classList.toggle('big')
  all('.extra-body').forEach(body=>body.classList.toggle('big',big))
  $('#size').textContent=big?'글자 작게':'글자 크게'
 }
 const related=d.related.filter(x=>hosts[x.outlet]&&safeUrl(x.url,hosts[x.outlet])&&x.paragraphs?.length)
 if(related.length){
  const section=$('.related')
  section.hidden=false
  section.innerHTML='<div class="row"><i class="cat news"></i><h2>더 읽어보기</h2></div>'
  for(const x of related){
   const details=document.createElement('details')
   const isOriginal=x.kind==='original'
   details.innerHTML=`<summary><small>${escape(x.outlet)} · ${dateText(x.date)}　${isOriginal?'관련 기사':'배경 해설'}</small>
   <b>${escape(x.title)}</b><span class="reason">${escape(x.reason)}</span>
   <span class="chevron" aria-hidden="true"></span></summary>
   <div class="more"><div class="byline">${isOriginal?'':'참고 기사 · '}${escape(x.outlet)}${x.author?' '+escape(x.author):''}　${dateText(x.date)}</div>
   <div class="story extra-body"></div><button class="fold jump">접기 ↑</button></div>`
   renderBody(details.querySelector('.story'),x)
   details.addEventListener('toggle',()=>{if(!details.open&&details.contains(term))closeWord()})
   details.querySelector('.fold').onclick=()=>{
    details.open=false
    details.querySelector('summary').focus({preventScroll:true})
    details.scrollIntoView({block:'start'})
   }
   section.append(details)
  }
 }
 const readingAs=profile
 const save=()=>{if(!rec?.finished_at)queue(r.id,state,readingAs)}
 const stop=startQuiz({root:$('#quiz'),d,state,save,escape,paw,goHome})
 if(!rec)save()
 const ps=[...story.querySelectorAll('p')]
 let wait
 function progress(){clearTimeout(wait);wait=setTimeout(()=>{
 if(state.step>=2)return
 let n=ps.filter(el=>el.getBoundingClientRect().top<innerHeight*.33).length-1
 if(n<0)n=0
 if(state.p!==n){state.p=n;save()}
 },500)}
 window.addEventListener('scroll',progress,{passive:true})
 cleanup=()=>{stop();clearTimeout(wait);window.removeEventListener('scroll',progress)}
 if(state.step===1||state.answers[0]&&state.step===0)$('#quiz').scrollIntoView()
 else if(state.step===0&&state.p)ps[state.p]?.scrollIntoView()
}
function renderRecords(){
 const thisMonth=day(new Date()).slice(0,7),list=[...issues].sort((a,b)=>b.reported.localeCompare(a.reported)||b.id-a.id)
 board.innerHTML='<h2 class="boardhead">학습기록</h2>'+[...(parentRole?[{name:names.child,records:library.child}]:[]),...watched].map(k=>{
  const done=Object.values(k.records).filter(r=>r.finished_at)
  const stamps=new Set(done.map(r=>day(new Date(r.finished_at))).filter(d=>d.startsWith(thisMonth)))
  return `<section class="kid"><div class="listhead"><h2>${escape(k.name)}</h2></div><div class="meta">이번 달 출석 <b>${stamps.size}일</b>　지금까지 읽은 기사 <b>${done.length}편</b></div><div class="calendar">${calendarCells(thisMonth,stamps)}</div>`+
  list.map(r=>{const v=k.records[r.id],end=v?.finished_at;return `<div class="entry ${end?'done':''}"><span class="status">${end?'읽음':v?'읽는 중':'안 읽음'}</span><span><b>${escape(r.title)}</b><small>${escape(r.outlet)} · ${dateText(r.reported)}${end?'　'+dateText(day(new Date(end)))+' 완료':''}</small></span></div>`}).join('')+'</section>'
 }).join('')
}
function goHome(){if(location.hash)location.hash='';else if(sessionId)route()}
$('#home').onclick=$('#back').onclick=goHome
$('#recordsBtn').onclick=()=>location.hash='records'
async function route(){
 if(!sessionId||!$('#login').hidden)return
 cleanup();closeWord();article.replaceChildren();board.replaceChildren();const stamp=++serial
 const id=Number(location.hash.match(/^#read\/(\d+)$/)?.[1])
 active=(kidId||parentRole)&&issues.some(r=>r.id===id)?id:null
 const viewing=!kidId&&!active&&(location.hash==='#records'||!parentRole)
 article.hidden=!active;$('#back').hidden=!active&&(!viewing||!parentRole);home.hidden=!!active||viewing;board.hidden=!viewing;$('#recordsBtn').hidden=!!kidId||!!active||viewing;window.scrollTo(0,0)
 if(viewing){
  cancelStamp();board.textContent='기록을 불러오고 있어요.'
  try{await refresh()}catch{if(stamp===serial)board.textContent='기록을 불러오지 못했어요. 다시 시도해 주세요.';return}
  if(stamp===serial)renderRecords()
  return
 }
 if(!active){renderShelf();return}
 cancelStamp()
 article.textContent='신문을 펼치고 있어요.'
 const {data,error}=await sb.from('reading_issues').select('*').eq('id',id).single()
 if(stamp!==serial)return
 if(error){article.textContent='기사를 열 수 없어요. 목록에서 다시 시도해 주세요.';return}
 showArticle(data)
}
window.addEventListener('hashchange',route)
document.addEventListener('visibilitychange',async()=>{
 if(document.hidden||!sessionId||active||!board.hidden||!$('#login').hidden)return
 try{await refresh();if(!active)renderShelf()}catch{notify('목록을 새로 불러오지 못했어요.',()=>location.reload())}
})
init()
