import {calculate,compare,samples} from './calc.mjs';
const $=s=>document.querySelector(s);
const form=$('#tool');
const money=new Intl.NumberFormat('ko-KR');
const won=n=>money.format(n)+'원';
const fmt=(label,key,opts)=>'<label>'+label+'<select name="'+key+'">'+opts.map(([v,t])=>'<option value="'+v+'">'+t+'</option>').join('')+'</select></label>';
const number=(label,key,holder,min=0)=>'<label>'+label+'<input name="'+key+'" type="number" min="'+min+'" step="1" inputmode="numeric" placeholder="'+holder+'"></label>';
const row=(attr,content)=>'<div class="fields" '+attr+'>'+content+'</div>';
function card(id){
 const sel=(l,k,o)=>fmt(l,id+'_'+k,o),n=(l,k,p,m)=>number(l,id+'_'+k,p,m);
 return '<section class="panel quote" data-card="'+id+'"><h2>02 <span>스튜디오 '+id+'</span></h2>'+
 row('',sel('요금 방식','mode',[['hourly','시간당 요금'],['package','패키지'],['fixed','확정 견적 직접 입력']])+n('기본 요금 (원)','price','예: 50000'))+
 row('data-time',n('최소 대관 (분)','minimum','제한 없으면 0'))+
 row('data-package hidden',n('패키지 포함 시간 (분)','included','예: 240',1)+n('초과 시간당 단가 (원)','over','초과 시에만 필요'))+
 '<details data-details><summary>인원·부가세·장비·예약금</summary>'+
 row('',sel('부가세','vat',[['unknown','확인 필요'],['included','포함 또는 별도 없음'],['extra','별도 10%']])+n('최대 인원 (선택)','max','알고 있을 때만',1))+
 row('data-extra-selector',sel('초과 인원 요금','extra',[['unknown','확인 필요'],['no','없거나 모두 포함'],['yes','초과 인원 요금 있음']]))+
 row('data-extra hidden',n('기준 인원 (명)','capacity','예: 4',1)+n('초과 1인 요금 (원)','unit','예: 5000')+sel('초과 요금 단위','per',[['once','예약당 1회'],['hour','시간당']]))+
 row('data-basis hidden',sel('초과 인원 과금 시간','basis',[['unknown','확인 필요'],['actual','실제 입실~퇴실 시간'],['billed','최소시간 반영 대관시간'],['included','패키지 포함 시간 이상']]))+
 row('',sel('장비·도색 등 옵션','gear',[['unknown','확인 필요'],['no','없거나 요금에 포함'],['yes','별도 요금 입력']])+n('예약금 (선택, 원)','deposit','총액의 일부일 때만'))+
 row('data-gear hidden',n('별도 옵션 합계 (원)','gearPrice','예: 30000'))+
 '<p class="hint">요금표 기준을 확인하세요. 부가세 처리가 항목마다 다르면 최종 견적을 확인한 뒤 총액으로 입력하세요.</p></details></section>';
}
$('#quotes').innerHTML=card('A')+'<div class="copy"><button id="copy" type="button">A 요금표 → B 복사</button><span id="copy-status" role="status"></span></div>'+card('B');
const coll=id=>[...form.elements].filter(e=>e.name.startsWith(id+'_'));
const get=id=>Object.fromEntries(coll(id).map(e=>[e.name.slice(2),e.value]));
function set(id,data){coll(id).forEach(e=>{const k=e.name.slice(2);e.value=data[k]??(e.tagName==='SELECT'?e.options[0].value:'');});}
const escape=s=>String(s).replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
function result(id,x){
 const amount=x.total===null?(x.lines.length?won(x.known):'—'):won(x.total);
 const entries=x.lines.map(([n,v])=>'<div><dt>'+escape(n)+'</dt><dd>'+won(v)+'</dd></div>').join('');
 return '<section class="result" data-result="'+id+'"><h3>스튜디오 '+id+' · '+(x.total===null?'확인된 금액':'예상 총액')+'</h3><strong class="amount">'+amount+'</strong>'+
 (x.total!==null?'<p>1인당 '+won(x.perPerson)+'</p>':'<p class="pending">미확정: '+x.pending.map(escape).join(' · ')+'</p>')+
 '<dl>'+entries+'</dl>'+
 (x.deposit!==null?'<p class="hint">예약금 '+won(x.deposit)+(x.balance!==null?' · 잔금 '+won(x.balance):' · 총액에 다시 더하지 않음')+'</p>':'')+
 (x.depositWarning?'<p class="pending">예약금 입력값을 확인하세요.</p>':'')+'</section>';
}
function render() {
 const common={minutes:$('#minutes').value,people:$('#people').value};
 const out=['A','B'].map(id=>{
  const x=get(id),c=$('[data-card='+id+']');
  for(const [n,hide] of Object.entries({time:x.mode!=='hourly',package:x.mode!=='package','extra-selector':x.mode==='fixed',extra:x.mode==='fixed'||x.extra!=='yes',basis:x.mode==='fixed'||x.extra!=='yes'||x.per!=='hour',gear:x.gear!=='yes'}))c.querySelector('[data-'+n+']').hidden=hide;
  return calculate(common,x);
 });
 const d=compare(...out);
 const noInput=!common.minutes&&!common.people;
 const verdict=$('#verdict');
 const text=noInput?'이용 조건과 두 곳의 요금을 입력하세요.':d.winner===null?'비교 보류 · 미확정 항목을 확인하세요.':d.winner==='tie'?'두 곳의 예상 총액이 같습니다.':'스튜디오 '+d.winner+'가 '+won(d.diff)+' 저렴합니다.'+(d.reason?' 가장 큰 차이는 '+d.reason+'입니다.':'');
 if(verdict.textContent!==text)verdict.textContent=text;
 verdict.dataset.status=d.winner===null?'pending':'ready';
 $('#results').innerHTML=result('A',out[0])+result('B',out[1]);
}
function clearNote(){$('#sample-note').hidden=true;$('#copy-status').textContent='';}
form.addEventListener('input',()=>{clearNote();render();});
form.addEventListener('submit',e=>e.preventDefault());
$('#copy').onclick=()=>{set('B',get('A'));clearNote();$('#copy-status').textContent='복사했습니다. B 요금표에 맞게 수정하세요.';render();};
$('#reset').onclick=()=>{form.reset();clearNote();for(const d of form.querySelectorAll('details'))d.open=false;render();};
for(let i=0;i<2;i++)$('#sample'+(i+1)).onclick=()=>{
 const s=samples[i];clearNote();$('#minutes').value=s.common.minutes;$('#people').value=s.common.people;set('A',s.a);set('B',s.b);render();
 const note=$('#sample-note');note.textContent=i===0?'예시 요금표: SYNC 청담 / 아테나 호리존, 별도 장비를 쓰지 않는 비교입니다.':'예시 요금표: 피치 / 래프터55. 공개 금액만 표시합니다. 결제 기준과 필요한 장비비를 확정하기 전에는 순위를 내지 않습니다.';note.hidden=false;
};
render();
