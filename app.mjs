import {createClient} from './vendor/auth.js'
import {day,ranges,safeUrl,hosts} from './core.mjs'
import {startQuiz} from './quiz.mjs'
const sb=createClient('https://rxzqlopkrlftbkzxrqmd.supabase.co','sb_publishable_bclbp7IfVuBQpzEFB-yJ5w_LhzyO0yo',{auth:{flowType:'pkce',storageKey:'reading-family-v1'}})
const $=s=>document.querySelector(s), all=s=>[...document.querySelectorAll(s)]
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const home=$('#shelf'),article=$('article'),notice=$('#notice'),pop=$('#definition')
const paw='<svg class="paw" viewBox="0 0 40 40" aria-hidden="true"><ellipse cx="6" cy="17" rx="4" ry="5.5"/><ellipse cx="15" cy="9" rx="4" ry="6"/><ellipse cx="25" cy="9" rx="4" ry="6"/><ellipse cx="34" cy="17" rx="4" ry="5.5"/><path d="M20 16C14 16 5 27 8 33S16 34 20 34 30 39 32 33 26 16 20 16"/></svg>'
let month=day(new Date()).slice(0,7),issues=[],records={},active=null,chain=Promise.resolve(),sessionId=null,cleanup=()=>{},serial=0
const pending=new Map()
const dateText=s=>s.split('-').join('. ')
function notify(message,act){
 notice.textContent=message;notice.hidden=!message
 if(act){const b=document.createElement('button');b.textContent='다시 시도';b.onclick=act;notice.append(b)}
}
function reset(){
 serial++;cleanup();closeWord();pending.clear();home.replaceChildren();article.replaceChildren();records={};issues=[];active=null;sessionId=null
 home.hidden=article.hidden=$('#account').hidden=true;$('#login').hidden=false;notify('')
}
async function leave(){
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
 const access=await sb.from('reading_access').select('uid').eq('uid',sessionId)
 if(access.error)throw access.error
 if(access.data.length!==1){await leave();$('#message').textContent='등록된 가족 계정으로만 읽을 수 있어요.';return}
 await refresh()
 $('#login').hidden=true;$('#account').hidden=false
 route()
 }catch{reset();$('#message').textContent='신문을 불러오지 못했어요. 연결을 확인해 주세요.';$('#retry').hidden=$('#google').hidden=false}
}
async function refresh(){
 const who=sessionId
 const [a,b]=await Promise.all([sb.from('reading_issues').select('id,title,reported,available,outlet'),sb.from('reading_progress').select('*')])
 if(!who||who!==sessionId||a.error||b.error)throw Error('load')
 issues=a.data;const synced=Object.fromEntries(b.data.map(r=>[r.issue,r]))
 for(const id of pending.keys())synced[id]=records[id]
 records=synced
}
function queue(id,state){
 const who=sessionId,copy=structuredClone(state)
 records[id]={...records[id],issue:id,state:copy};pending.set(id,copy)
 async function save(){
 if(sessionId!==who||pending.get(id)!==copy)return
 try{
 const {data,error}=await sb.from('reading_progress').upsert({issue:id,state:copy},{onConflict:'issue'}).select().single()
 if(error)throw error
 if(who!==sessionId||pending.get(id)!==copy)return
 pending.delete(id);records[id]=data;if(!pending.size)notify('')
 if(active===null)renderShelf()
 if(active===id&&data.finished_at&&$('#saved'))$('#saved').textContent='발도장을 찍었어요.'
 }catch{if(sessionId===who)notify('아직 저장하지 못했어요. 창을 닫기 전에 다시 시도해 주세요.',retry)}
 }
 chain=chain.then(save,save)
}
function retry(){for(const [id,state] of pending)queue(id,state)}
window.addEventListener('online',retry)
window.addEventListener('beforeunload',e=>{if(pending.size){e.preventDefault();e.returnValue=true}})
sb.auth.onAuthStateChange((event,s)=>{if(sessionId&&(event==='SIGNED_OUT'||s?.user.id!==sessionId)){reset();location.reload()}})
function renderShelf(){
 const today=day(new Date()),[year,m]=month.split('-').map(Number)
 const done=Object.values(records).filter(r=>r.finished_at).map(r=>day(new Date(r.finished_at))).filter(d=>d.startsWith(month)),stamps=new Set(done)
 const start=new Date(year,m-1,1).getDay(),days=new Date(year,m,0).getDate()
 let calendar=[...'일월화수목금토'].map(x=>'<strong>'+x+'</strong>').join('')
 for(let i=0;i<Math.ceil((start+days)/7)*7;i++){
 const n=i-start+1,d=month+'-'+String(n).padStart(2,'0'),mark=stamps.has(d)
 calendar+=n>0&&n<=days?'<span aria-label="'+n+'일'+(mark?' 출석':'')+'" class="'+(d===today?'today ':'')+(mark?'marked':'')+'">'+n+(mark?paw:'')+'</span>':'<span></span>'
 }
 const list=[...issues].sort((a,b)=>Number(!!records[a.id]?.finished_at)-Number(!!records[b.id]?.finished_at)||b.reported.localeCompare(a.reported)||b.id-a.id)
 home.innerHTML=`<div class="month row between"><div><div class="row"><button id="prev" aria-label="이전 달">‹</button><h2>${year}년 ${m}월 출석부</h2><button id="next" aria-label="다음 달" ${month>=today.slice(0,7)?'disabled':''}>›</button></div>
 <div class="meta">출석 <b>${stamps.size}일</b>　읽은 기사 <b>${done.length}편</b></div></div><i class="cat" aria-label="도장 찍는 훈제"></i></div>
 <div class="calendar">${calendar}</div><div class="listhead"><h2>우리 집 기사 목록</h2><i class="cat wave" aria-label="신문을 든 연어"></i></div>`+
 (list.map(r=>{const v=records[r.id],done=v?.finished_at;return `<button class="entry ${done?'done':''}" data-id="${r.id}"><span class="status">${done?'읽음':v?'읽는 중':'안 읽음'}</span><span><b>${escape(r.title)}</b><small>제${r.id}호　${escape(r.outlet)} · ${dateText(r.reported)}</small></span><span class="arrow">›</span></button>`}).join('')||'<p class="empty">첫 신문을 기다리고 있어요.</p>')
 const shift=n=>{month=day(new Date(Date.UTC(year,m-1+n,1))).slice(0,7);renderShelf()}
 $('#prev').onclick=()=>shift(-1);$('#next').onclick=()=>shift(1)
 all('.entry').forEach(b=>b.onclick=()=>location.hash='read/'+b.dataset.id)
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
function showArticle(r){
 const d=r.data,rec=records[r.id],state=structuredClone(rec?.state||{step:0,p:0,answers:[]})
 article.innerHTML=`<div class="tools"><span>제${r.id}호 · <span class="word">초록색 낱말</span>을 눌러 보세요</span><button id="size">글자 크게</button></div><h1>${escape(r.title)}</h1>
 <div class="byline"><span>${escape(r.outlet)} · ${escape(d.author||'')}　${dateText(r.reported)}</span>${safeUrl(d.url)?'<a href="'+escape(d.url)+'" target="_blank" rel="noopener noreferrer">원문 보기 ↗</a>':''}</div>
 <div class="story"></div><section class="related" hidden></section><section class="quiz" id="quiz"></section>`
 const story=$('.story')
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
 $('#size').onclick=()=>{$('#size').textContent=story.classList.toggle('big')?'글자 작게':'글자 크게'}
 const related=d.related.filter(x=>hosts[x.outlet]&&safeUrl(x.url,hosts[x.outlet]))
 if(related.length){$('.related').hidden=false;$('.related').innerHTML='<div class="row"><i class="cat news"></i><h2>훈제와 더 읽어 봐요</h2></div>'+related.map(x=>`<a href="${escape(x.url)}" target="_blank" rel="noopener noreferrer"><small>${escape(x.outlet)} · ${escape(x.date)}</small><b>${escape(x.title)} ↗</b><p>${escape(x.reason)}</p></a>`).join('')}
 const save=()=>{if(!rec?.finished_at)queue(r.id,state)}
 const stop=startQuiz({root:$('#quiz'),d,state,save,escape,paw,goHome,saved:!!rec?.finished_at})
 if(!rec)save()
 const ps=all('.story p')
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
function goHome(){if(location.hash)location.hash='';else if(sessionId)route()}
$('#home').onclick=$('#back').onclick=goHome
async function route(){
 if(!sessionId||!$('#login').hidden)return
 cleanup();closeWord();article.replaceChildren();const stamp=++serial
 const id=Number(location.hash.match(/^#read\/(\d+)$/)?.[1])
 active=issues.some(r=>r.id===id)?id:null
 article.hidden=$('#back').hidden=!active;home.hidden=!!active;window.scrollTo(0,0)
 if(!active){renderShelf();return}
 article.textContent='신문을 펼치고 있어요.'
 const {data,error}=await sb.from('reading_issues').select('*').eq('id',id).single()
 if(stamp!==serial)return
 if(error){article.textContent='기사를 열 수 없어요. 목록에서 다시 시도해 주세요.';return}
 showArticle(data)
}
window.addEventListener('hashchange',route)
document.addEventListener('visibilitychange',async()=>{
 if(document.hidden||!sessionId||active||!$('#login').hidden)return
 try{await refresh();if(!active)renderShelf()}catch{notify('목록을 새로 불러오지 못했어요.',()=>location.reload())}
})
init()
