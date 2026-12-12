import {test} from 'node:test'
import assert from 'node:assert/strict'
import {grade,validate,mode,day,ranges,safeUrl} from '../core.mjs'
import {readFileSync} from 'node:fs'
const sample=()=>JSON.parse(readFileSync(new URL('../NEWS_RULES.md',import.meta.url),'utf8').split('```json')[1].split('```')[0])
test('원문 위치와 출제 규칙',()=>{
 let row=sample()
 assert.equal(validate(row),true)
 assert.equal(ranges(row.data,1)[0].start,9)
 row.data.terms[0].n=2;assert.throws(()=>validate(row))
 row=sample();row.data.questions.pop();assert.throws(()=>validate(row))
 assert(!safeUrl('https://www.donga.com.example.org','donga.com'))
 assert(safeUrl('https://www.donga.com/news','donga.com'))
 assert(!safeUrl('javascript:alert(0)'))
 assert.equal(day(new Date('2026-12-12T15:00:00Z')),'2026-12-13')
})
for(let type=1;type<=20;type++)test('유형 '+type+' 정답 및 오답',()=>{
 const m=mode(type),row=sample(),q=row.data.questions[0];q.type=type
 row.data.questions[1].type=[13,14,15,16].includes(type)?1:13
 let wrong='c',right=q.answer
 if(m==='order'){q.answer=right=['b','c','a'];wrong=['a','c','b']}
 if(m==='sentence'){q.items={a:row.data.paragraphs[0],b:row.data.paragraphs[1]};wrong='a'}
 if(['groups','lines','slots'].includes(m)){
  q.targets={x:'첫째',y:'둘째',z:'셋째'}
  q.answer={a:'y',b:'x',c:m==='groups'?'x':'z'}
  right={c:q.answer.c,a:'y',b:'x'};wrong={a:'x',b:'y',c:'z'}
  assert(!grade(q,{a:'y'}))
 }
 assert(validate(row));assert(grade(q,right));assert(!grade(q,wrong));assert(!grade(q,null))
})
test('관련 글은 각 글의 문단을 기준으로 어휘를 검사하고 빈 글을 거절함',()=>{
 const row=sample()
 const item={outlet:'동아일보',url:'https://www.donga.com/news/sample',kind:'context',title:'예시',reason:'예시 배경',date:'2026-01-01',paragraphs:['가상의 배경 설명입니다.'],terms:[{p:1,word:'배경',meaning:'어떤 일과 관련된 상황'}]}
 row.data.related.push(item)
 assert(validate(row))
 item.terms[0].p=2
 assert.throws(()=>validate(row))
 item.paragraphs=[]
 assert.throws(()=>validate(row))
})
