// Place the animation on the final ink itself. The parent and paw share
// the impact beat, so the impression stays on its date throughout the shake.
export function stampDay(root, date) {
 const book=root.querySelector('.attendance')
 const paw=book?.querySelector('[data-date="'+date+'"] .paw')
 if(!paw)return
 let r=paw.getBoundingClientRect()
 if(r.bottom>innerHeight-28||r.top<28){
  paw.scrollIntoView({block:'center',behavior:'instant'})
  r=paw.getBoundingClientRect()
 }
 if(!paw.animate||matchMedia('(prefers-reduced-motion: reduce)').matches)return
 const x=r.left+r.width/2, y=r.top+r.height/2
 const size=Math.min(176,innerWidth*.34,innerHeight*.28)
 const k=size/paw.clientWidth
 const lift=Math.min(124,Math.max(0,y-size*.60-10))
 const slide=Math.min(innerWidth-size*.62-6,Math.max(size*.62+6,x+(innerWidth/2-x)*.35))-x
 const pose=(dx,dy,angle,sx,sy=sx)=>'translate(-50%,-50%) translate('+dx+'px,'+dy+'px) rotate('+angle+'deg) scale('+sx+','+sy+')'
 const drop=630,settle=330
 book.classList.add('stamping')
 paw.parentElement.classList.add('landing')
 const fall=paw.animate([
  {offset:0,transform:pose(slide,-lift-6,-26,k*.94),opacity:0},
  {offset:.16,transform:pose(slide,-lift,-24,k),opacity:1},
  {offset:.36,transform:pose(slide,-lift,-24,k),opacity:1,easing:'cubic-bezier(.54,.02,.84,.50)'},
  {offset:1,transform:pose(0,0,-15,1),opacity:1}
 ],{duration:drop,easing:'linear'})
 const press=paw.animate([
  {offset:0,transform:pose(0,0,-15,1)},
  {offset:.13,transform:pose(0,1,-12,1.20,.83)},
  {offset:.35,transform:pose(-1,-1,-19,.95,1.1)},
  {offset:.56,transform:pose(1,0,-13,1.05,.97)},
  {offset:.78,transform:pose(0,0,-16,.99,1.01)},
  {offset:1,transform:pose(0,0,-15,1)}
 ],{delay:drop,duration:settle,easing:'ease-out'})
 const shake=book.animate([
  {offset:0,transform:'none'},
  {offset:.13,transform:'translate(1px,4px) rotate(.24deg)'},
  {offset:.33,transform:'translate(-1.5px,-2.5px) rotate(-.19deg)'},
  {offset:.56,transform:'translate(1px,1.4px) rotate(.1deg)'},
  {offset:.78,transform:'translate(-.5px,-.6px) rotate(-.04deg)'},
  {offset:1,transform:'none'}
 ],{delay:drop,duration:settle,easing:'ease-out'})
 const start=document.timeline.currentTime
 if(start!==null)for(const anim of [fall,press,shake])anim.startTime=start
 const clear=()=>{book.classList.remove('stamping');paw.parentElement?.classList.remove('landing')}
 shake.onfinish=shake.oncancel=clear
}
