export const types=['','내용 일치','내용 불일치','OX 분류','육하원칙','사건 순서','빠진 사건','인물과 행동','변화 전후','원인과 결과','목적과 수단','문제와 해결','사실과 의견','뜻 보고 낱말','낱말과 뜻','빈칸 채우기','같은 뜻','제목 붙이기','중심 문장','근거 찾기','요약문 완성']
export const mode=n=>n===5?'order':[3,8,12].includes(n)?'groups':[7,9,10,14].includes(n)?'lines':[4,6,11,15,20].includes(n)?'slots':[18,19].includes(n)?'sentence':'choice'
export const hosts={'조선일보':'chosun.com','중앙일보':'joongang.co.kr','동아일보':'donga.com','경향신문':'khan.co.kr','한국일보':'hankookilbo.com','한국경제':'hankyung.com','매일경제':'mk.co.kr','연합뉴스':'yna.co.kr'}
export function safeUrl(s,host){
 try{const u=new URL(s);return u.protocol==='https:'&&!u.username&&!u.password&&(!host||u.hostname===host||u.hostname.endsWith('.'+host))}catch{return false}
}
export const day=d=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(d)
export function grade(q,v){
 const a=q.answer
 if(Array.isArray(a)) return Array.isArray(v)&&v.length===a.length&&a.every((x,i)=>v[i]===x)
 if(typeof a==='object')return !!v&&Object.keys(a).length===Object.keys(v).length&&Object.keys(a).every(k=>a[k]===v[k])
 return a===v
}
export function initial(q){
 const m=mode(q.type)
 return m==='order'?Object.keys(q.items):['lines','groups','slots'].includes(m)?{}:null
}
export function ranges(d,n){
 const p=d.paragraphs[n],list=[]
 for(const t of d.terms.filter(t=>t.p===n+1)){
  let start=-1
  for(let j=0;j<(t.n??1);j++){start=p.indexOf(t.word,start+1);if(start<0)throw Error('낱말 위치 오류')}
  list.push({...t,start,end:start+t.word.length})
 }
 return list.sort((a,b)=>a.start-b.start)
}
export function validate(row){
 const d=row.data,ok=(b,msg)=>{if(!b)throw Error(msg)},str=s=>typeof s==='string'&&s.trim().length>0
 const date=s=>/^\d{4}-\d\d-\d\d$/.test(s)&&new Date(s).toISOString().slice(0,10)===s
 ok(Number.isInteger(row.id)&&row.id>0&&str(row.title)&&str(row.outlet)&&date(row.reported)&&date(row.available)&&safeUrl(d.url),'출처 확인')
 ok(d.paragraphs.length&&d.paragraphs.every(str),'원문 누락')
 const ref=i=>Number.isInteger(i)&&i>=1&&i<=d.paragraphs.length
 for(const source of [d,...d.related]){
  ok(source.paragraphs?.length&&source.paragraphs.every(str)&&Array.isArray(source.terms),'본문과 어휘 필수')
  for(const t of source.terms)ok(Number.isInteger(t.p)&&t.p>=1&&t.p<=source.paragraphs.length&&str(t.word)&&str(t.meaning)&&Number.isInteger(t.n??1)&&(t.n??1)>0,'낱말 확인')
  source.paragraphs.forEach((_,i)=>ranges(source,i).forEach((t,j,a)=>ok(!j||t.start>=a[j-1].end,'낱말 겹침')))
 }
 ok(d.related.length<=3&&new Set(d.related.map(r=>r.url)).size===d.related.length,'관련 기사 중복')
 for(const r of d.related)ok(['original','context'].includes(r.kind)&&hosts[r.outlet]&&safeUrl(r.url,hosts[r.outlet])&&r.url!==d.url&&str(r.title)&&str(r.reason)&&date(r.date),'관련 기사 확인')
 ok(d.questions.length===2&&d.questions[0].type!==d.questions[1].type&&d.questions.some(q=>![13,14,15,16].includes(q.type)),'두 문제 구성 확인')
 for(const q of d.questions){
  ok(Number.isInteger(q.type)&&types[q.type]&&str(q.prompt)&&str(q.hint)&&str(q.why)&&q.proof.length&&q.proof.every(ref),'문항 정보 확인')
  let m=mode(q.type),a=q.answer,I=Object.keys(q.items),T=Object.keys(q.targets||{})
  ok(I.length>=2&&[...I,...T].every(id=>/^[a-z][a-z0-9_]*$/.test(id)&&!(id in Object.prototype))&&Object.values(q.items).every(str)&&Object.values(q.targets||{}).every(str),'보기 확인')
  if(m==='order')ok(Array.isArray(a)&&a.length===I.length&&new Set(a).size===I.length&&a.every(k=>I.includes(k))&&!grade(q,I),'카드 순서 확인')
  else if(['choice','sentence'].includes(m)){
   ok(I.includes(a),'선택 정답 확인')
   if(m==='sentence')ok(I.every(k=>d.paragraphs.some(p=>p.includes(q.items[k]))),'근거 문장은 원문 그대로')
  }else{
   ok(T.length&&Object.keys(a).length===I.length&&I.every(k=>T.includes(a[k])),'짝 확인')
   if(m!=='groups')ok(I.length===T.length&&new Set(Object.values(a)).size===I.length,'일대일 대응 확인')
  }
 }
 return true
}
