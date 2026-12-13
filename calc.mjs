const missing = v => v === '' || v === undefined || v === null;
const num = (v, min=0, integral=false) => {
  if (missing(v) || !/^\d+(?:\.\d+)?$/.test(String(v))) return null;
  const n = Number(v);
  return Number.isFinite(n) && n >= min && n <= 1e10 && (!integral || Number.isSafeInteger(n)) ? n : null;
};
export function calculate(common, q) {
  const pending=[], lines=[];
  const minutes=num(common.minutes,1,true), people=num(common.people,1,true);
  if (!minutes) pending.push('입실부터 퇴실까지의 시간');
  if (!people) pending.push('방문 인원');
  const read=(v,label,min=0,i=true)=>{const n=num(v,min,i);if(n===null)pending.push(label);return n;};
  const max=num(q.max,1,true);
  if (!missing(q.max)&&max===null)pending.push('최대 인원 확인');
  if (max && people > max) pending.push('최대 인원 초과: 이용 가능 여부 확인');
  const price=read(q.price,'기본 요금'); let billed=minutes, base=null;
  if(q.mode==='fixed') {
    if(price!==null)lines.push(['확정 견적',price]);
  } else if(q.mode==='package') {
    const included=read(q.included,'패키지 포함 시간',1);
    base=price;
    if(minutes&&included!==null&&minutes>included) {
      const over=read(q.over,'패키지 초과 단가');
      if(over!==null) lines.push(['패키지 초과 요금',(minutes-included)/60*over]);
    }
  } else {
    const min=read(q.minimum,'최소 대관 시간');
    if(minutes&&min!==null){billed=Math.max(minutes,min);if(price!==null)base=billed/60*price;}
  }
  if(base!==null)lines.unshift([q.mode==='package'?'패키지 요금':'기본 대관료',base]);
  if(q.mode!=='fixed') {
    if(q.extra==='yes') {
      const cap=read(q.capacity,'기준 인원',1);
      if(people&&cap!==null&&people>cap) {
        const unit=read(q.unit,'초과 인원 1인 요금');
        if(unit!==null) {
          if(q.per==='once')lines.push(['초과 인원비',(people-cap)*unit]);
          else if(q.per==='hour') {
            if(q.basis==='actual'&&minutes)lines.push(['초과 인원비',(people-cap)*unit*minutes/60]);
            else if(q.basis==='billed'&&billed)lines.push(['초과 인원비',(people-cap)*unit*billed/60]);
            else if(q.basis==='included'&&q.mode==='package'&&Number(q.included)>0)lines.push(['초과 인원비',(people-cap)*unit*Math.max(minutes,Number(q.included))/60]);
            else pending.push('초과 인원비 과금 시간');
          } else pending.push('초과 인원비 단위');
        }
      }
    } else if(q.extra!=='no') pending.push('인원 추가 요금 확인');
  }
  if(q.gear==='yes'){const gear=read(q.gearPrice,'장비·도색·주차 비용');if(gear!==null)lines.push(['추가 옵션',gear]);}
  else if(q.gear!=='no')pending.push('장비·도색 등 옵션 비용 미확인');
  const round = n => Math.round(n);
  const rounded = lines.map(([n,v])=>[n,round(v)]);
  const subtotal=rounded.reduce((s,[,v])=>s+v,0);
  if(q.vat==='extra') rounded.push(['부가세',round(subtotal/10)]);
  else if(q.vat!=='included') pending.push('부가세 포함 여부');
  const known=rounded.reduce((s,[,v])=>s+v,0);
  const status=[...new Set(pending)];
  const total=status.length ? null : known;
  const deposit=num(q.deposit,0,true);
  const balance=total!==null&&deposit!==null&&deposit<=total?total-deposit:null;
  return {lines:rounded,known,total,pending:status,billed,deposit,balance,depositWarning:(!missing(q.deposit)&&deposit===null)||(total!==null&&deposit>total),perPerson:total!==null&&people?round(total/people):null};
}
export function compare(a,b) {
  if(a.total===null||b.total===null)return {winner:null,diff:null,reason:null};
  if(a.total===b.total)return {winner:'tie',diff:0,reason:null};
  const winner=a.total<b.total?'A':'B', low=winner==='A'?a:b,high=winner==='A'?b:a;
  const sum=(o,n)=>o.lines.filter(([k])=>k===n).reduce((s,[,v])=>s+v,0);
  const group=(o,n)=>n==='대관·패키지 요금'?sum(o,'기본 대관료')+sum(o,'패키지 요금')+sum(o,'확정 견적'):sum(o,n);
  const reason=['대관·패키지 요금','패키지 초과 요금','초과 인원비','추가 옵션','부가세'].map(n=>[n,group(high,n)-group(low,n)]).sort((x,y)=>y[1]-x[1])[0];
  return {winner,diff:Math.abs(a.total-b.total),reason:reason[1]>0?reason[0]:null};
}
export const samples=[
 {common:{minutes:'240',people:'6'},a:{mode:'package',price:'400000',included:'240',extra:'yes',capacity:'4',unit:'10000',per:'once',vat:'extra',gear:'no'},b:{mode:'hourly',price:'40000',minimum:'120',extra:'yes',capacity:'4',unit:'5000',per:'hour',basis:'billed',vat:'extra',gear:'no'}},
 {common:{minutes:'480',people:'8'},a:{mode:'package',price:'720000',included:'480',extra:'no',max:'9',vat:'unknown',gear:'no'},b:{mode:'hourly',price:'110000',minimum:'240',extra:'yes',capacity:'10',unit:'5500',per:'hour',basis:'billed',vat:'unknown',gear:'unknown'}}
];
