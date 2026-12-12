import {grade,mode,initial,types} from './core.mjs'
export function startQuiz({root,d,state,save,escape:E,paw,goHome,saved}){
 const $=s=>root.querySelector(s)
 let selected=null,why='',hint=false,won=false,drag,frame,oldClick=0
 const question=()=>d.questions[state.step]
 const value=()=>state.answers[state.step]
 const put=v=>{state.answers[state.step]=v;selected=null;why='';draw();save()}
 function move(i,j){
  if(i===j||j<0||j>=value().length)return
  const next=[...value()];next.splice(j,0,next.splice(i,1)[0]);put(next)
 }
 function pair(key,t){
  const v={...value()}
  if(mode(question().type)!=='groups')for(const k of Object.keys(v))if(v[k]===t)delete v[k]
  if(value()[key]===t)delete v[key];else v[key]=t
  put(v)
 }
 function renderInput(q,m,v){
  const I=Object.keys(q.items),T=Object.keys(q.targets||{}),press=k=>selected===k
  if(m==='order')return v.map((k,i)=>`<div class="event" data-index="${i}" data-drag="${i}" role="button" tabindex="0" aria-pressed="${press(i)}"><span class="num">${i+1}</span><span>${E(q.items[k])}</span><div class="moves"><button aria-label="${i+1}번 위로" data-delta="-1" ${!i?'disabled':''}>↑</button><button aria-label="${i+1}번 아래로" data-delta="1" ${i===v.length-1?'disabled':''}>↓</button></div></div>`).join('')
  if(m==='lines'){
   const card=(k,side)=>`<button class="match" data-side="${side}" data-key="${k}" aria-pressed="${press(side+k)}">${E((side==='a'?q.items:q.targets)[k])}</button>`
   return '<div class="board">'+I.map((k,i)=>card(k,'a')+card(T[i],'b')).join('')+'<svg aria-hidden="true"></svg></div>'
  }
  if(['groups','slots'].includes(m))return '<div class="chips">'+I.map(k=>`<button class="chip" data-drag="${k}" data-item="${k}" aria-pressed="${press(k)}">${E(q.items[k])}${v[k]?' ✓':''}</button>`).join('')+'</div><div class="buckets '+(m==='slots'?'stacked':'')+'">'+T.map(t=>`<button class="slot" data-target="${t}"><b>${E(q.targets[t])}</b>${I.filter(k=>v[k]===t).map(k=>'<span>'+E(q.items[k])+'</span>').join('')}</button>`).join('')+'</div>'
  return I.map((k,i)=>`<button class="pick" data-choice="${k}" aria-pressed="${v===k}"><span class="num">${i+1}</span>${E(q.items[k])}</button>`).join('')
 }
 function lines(){
  const board=$('.board');if(!board)return
  const svg=$('svg'),r=board.getBoundingClientRect();svg.replaceChildren()
  for(const [i,[k,t]] of Object.entries(Object.entries(value()))){
    const a=$('[data-side="a"][data-key="'+k+'"]'),b=$('[data-side="b"][data-key="'+t+'"]'),x=a.getBoundingClientRect(),y=b.getBoundingClientRect()
    const color=['#207356','#ae492e','#535da5','#926123'][i%4]
    for(const el of [a,b]){el.classList.add('paired');el.style.setProperty('--line',color)}
    const line=document.createElementNS('http://www.w3.org/2000/svg','line')
    for(const [attr,val] of Object.entries({x1:x.right-r.left,x2:y.left-r.left,y1:x.top+x.height/2-r.top,y2:y.top+y.height/2-r.top,stroke:color,'stroke-width':3}))line.setAttribute(attr,val)
    svg.append(line)
  }
 }
 function draw(){
  if(state.step===2){
   root.innerHTML='<div class="complete"><i class="cat happy"></i><h2>'+paw+' 두 문제 모두 맞혔어요</h2><p id="saved">'+(saved?'발도장을 찍었어요.':'발도장을 찍고 있어요.')+'</p><button id="return" class="primary">목록으로</button></div>'
   $('#return').onclick=goHome;return
  }
  const q=question(),m=mode(q.type)
  if(state.answers[state.step]===undefined)state.answers[state.step]=initial(q)
  const v=value(),ready=m==='order'||(['groups','lines','slots'].includes(m)?Object.keys(v).length===Object.keys(q.items).length:!!v)
  const tips={order:'카드를 끌어 옮겨요. 먼저 일어난 일을 맨 위에 놓아요.',lines:'왼쪽과 오른쪽을 하나씩 눌러 이어요. 다시 누르면 고칠 수 있어요.',groups:'카드를 알맞은 곳으로 끌어 놓아요.',slots:'카드를 알맞은 칸으로 옮겨요.',choice:'답을 하나 골라요.',sentence:'본문에서 가져온 문장 중 한 문장을 골라요.'}
  root.innerHTML=`<div class="qhead"><i class="cat think"></i><div><strong>연어와 함께 · ${state.step+1} / 2 · ${types[q.type]}</strong><h2>${E(q.prompt)}</h2></div></div>
  <p class="tip">${tips[m]}</p><div id="inputs" ${won?'inert':''}>${renderInput(q,m,v)}</div>
  <div role="status" class="feedback ${won?'yes':''}">${E(why)}</div>
  <div class="actions"><button class="jump" id="hint" aria-expanded="${hint}">${hint?'원문 접기':'원문 다시 보기'}</button><button id="check" class="primary" ${ready?'':'disabled'}>${won?'다음 문제':'정답 확인'}</button></div>`+
  (hint?'<div class="hint">'+q.proof.map(i=>'<strong>'+i+'문단</strong><p>'+E(d.paragraphs[i-1])+'</p>').join('')+'</div>':'')
  lines()
 }
 function act(e){
  if(Date.now()<oldClick)return
  const el=e.target.closest('button,.event');if(!el||state.step===2)return
  const v=value(),q=question(),ds=el.dataset
  if(el.id==='hint'){hint=!hint;draw();$('.hint')?.scrollIntoView({block:'nearest'});return}
  if(el.id==='check'){
    if(won){won=false;hint=false;selected=null;why='';state.step++;draw();save();root.scrollIntoView({block:'start'});return}
    won=grade(q,v);hint=false;why=won?'맞았어요. '+q.why:q.hint
    if(won&&state.step===1){
     state.step=2;draw();const p=document.createElement('p');p.textContent=q.why;$('#saved').before(p);save();root.scrollIntoView({block:'nearest'});return
    }
    draw();$('.feedback').scrollIntoView({block:'nearest'});return
  }
  if(won)return
  if(ds.choice)return put(ds.choice)
  if(ds.delta){const i=+el.closest('.event').dataset.index;return move(i,i+Number(ds.delta))}
  if(ds.index!==undefined){
   const i=+ds.index
   if(selected!==null&&selected!==i)return move(selected,i)
   selected=selected===i?null:i
  }
  if(ds.item)selected=selected===ds.item?null:ds.item
  if(ds.target&&selected)return pair(selected,ds.target)
  if(ds.side){
   const x=ds.side+ds.key
   if(selected&&selected[0]!==ds.side)return ds.side==='a'?pair(ds.key,selected.slice(1)):pair(selected.slice(1),ds.key)
   selected=x===selected?null:x
  }
  draw()
 }
 function track(){
  if(!drag?.ghost)return
  const {x,y,ghost,dx,dy}=drag
  ghost.style.left=x-dx+'px';ghost.style.top=y-dy+'px'
  if(y<64||y>innerHeight-64)window.scrollBy(0,y<64?-9:9)
  $('.over')?.classList.remove('over')
  const t=document.elementFromPoint(x,y)?.closest('[data-index],[data-target]')
  drag.over=t&&root.contains(t)?t:null;drag.over?.classList.add('over')
  frame=requestAnimationFrame(track)
 }
 function cancel(){
  cancelAnimationFrame(frame);drag?.ghost?.remove();drag?.el.classList.remove('dragging');$('.over')?.classList.remove('over');drag=null
 }
 function down(e){
  const el=e.target.closest('[data-drag]');if(!el||won||!e.isPrimary||e.button!==0||e.target.closest('.moves'))return
  const r=el.getBoundingClientRect()
  drag={el,r,id:e.pointerId,dx:e.clientX-r.left,dy:e.clientY-r.top,x:e.clientX,y:e.clientY};el.setPointerCapture(e.pointerId)
 }
 function moving(e){
  if(!drag||e.pointerId!==drag.id)return
  if(!drag.ghost){
   if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<6)return
   const g=drag.el.cloneNode(true);g.classList.add('moving');g.style.width=drag.r.width+'px';document.body.append(g)
   drag.el.classList.add('dragging');drag.ghost=g;frame=requestAnimationFrame(track)
  }
  drag.x=e.clientX;drag.y=e.clientY
 }
 function up(e){
  if(!drag||e.pointerId!==drag.id)return
  const from=drag.el.dataset.drag,t=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-index],[data-target]'),moved=!!drag.ghost
  cancel();if(!moved)return
  oldClick=Date.now()+90
  if(!t||!root.contains(t))return
  if(t.dataset.target)pair(from,t.dataset.target)
  else move(+from,+t.dataset.index)
 }
 const events={click:act,pointerdown:down,pointermove:moving,pointerup:up,pointercancel:cancel,keydown:e=>{if(e.target.matches('.event')&&['Enter',' '].includes(e.key)){e.preventDefault();act(e)}}}
 for(const [k,f] of Object.entries(events))root.addEventListener(k,f)
 const observer=new ResizeObserver(lines);observer.observe(root);draw()
 return ()=>{cancel();observer.disconnect();for(const [k,f] of Object.entries(events))root.removeEventListener(k,f)}
}
