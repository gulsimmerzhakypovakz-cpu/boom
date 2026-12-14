{
const REGIONS=[["abai","Абайская область","Абай"],["akmola","Акмолинская область","Акмола"],["aktobe","Актюбинская область","Актобе"],["almaty-obl","Алматинская область","Алматинская"],["atyrau","Атырауская область","Атырау"],["vko","Восточно-Казахстанская область","ВКО"],["zhambyl","Жамбылская область","Жамбыл"],["zhetysu","Жетысуская область","Жетысу"],["zko","Западно-Казахстанская область","ЗКО"],["karaganda","Карагандинская область","Караганда"],["kostanay","Костанайская область","Костанай"],["kyzylorda","Кызылординская область","Кызылорда"],["mangystau","Мангистауская область","Мангистау"],["pavlodar","Павлодарская область","Павлодар"],["sko","Северо-Казахстанская область","СКО"],["turkistan","Туркестанская область","Туркестан"],["ulytau","Улытауская область","Улытау"],["astana","г. Астана","Астана"],["almaty","г. Алматы","Алматы"],["shymkent","г. Шымкент","Шымкент"]];
const RN=Object.fromEntries(REGIONS.map(r=>[r[0],r[1]])),RS=Object.fromEntries(REGIONS.map(r=>[r[0],r[2]]));
const F=[["dairy","Молочно-товарные фермы","МТФ","var(--d)"],["feedlot","Откормочные площадки","Откорм","var(--f)"],["poultry","Птицефабрики","ПФ","var(--p)"]];
const M=[["sum","Все объекты","var(--t)"],...F.map(f=>[f[0],f[2],f[3]])];
const CITY={astana:1,almaty:1,shymkent:1};
const LBL={akmola:[556,116],astana:[642,180],"almaty-obl":[716,388],almaty:[766,470],turkistan:[538,404],shymkent:[600,494]};
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=v=>v==null||v===''?'—':(+v).toLocaleString('ru-RU');
const dt=t=>t?new Date(t).toLocaleString('ru-RU',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'}):'—';
const dd=t=>t?new Date(t).toLocaleDateString('ru-RU'):'—';
const DAY=864e5;
const val=(d,k)=>d?(k==='sum'?(+d.dairy||0)+(+d.feedlot||0)+(+d.poultry||0):+d[k]||0):0;
const VIEWS=['login','noregion','dash','form','users'];
function show(v){for(const x of VIEWS)$('v-'+x).hidden=x!==v;for(const t of ['dash','form','users'])$('t-'+t).setAttribute('aria-selected',t===v)}
function status(t){$('status').hidden=!t;$('status').textContent=t||''}

if(!window.supabase||!window.SUPABASE_URL||/ВСТАВЬТЕ/.test(window.SUPABASE_URL)){status('Сайт ещё не подключён к Supabase: заполните файл config.js.');}
else{
const sb=window.supabase.createClient(window.SUPABASE_URL,window.SUPABASE_ANON_KEY);
const canAll=()=>!!(profile&&(profile.is_admin||profile.is_viewer));
const login=e=>String(e||'').replace(/@oblasti\.local$/,'');
let me=null,profile=null,data={},farms=[],logs=[],sel='',metric='sum',sortK='n',sortD=1;

/* ---------- static UI ---------- */
$('reg').insertAdjacentHTML('beforeend',REGIONS.map(([k,n])=>`<option value="${k}">${esc(n)}</option>`).join(''));
$('dreg').innerHTML='<option value="">Республика Казахстан</option>'+REGIONS.map(([k,n])=>`<option value="${k}">${esc(n)}</option>`).join('');
$('mseg').innerHTML=M.map(([k,n,c])=>`<button type="button" data-m="${k}" style="--mc:${c}" aria-pressed="${k===metric}">${n}</button>`).join('');
const ST={active:'Действующий',building:'Строится',idle:'Не работает'};
const KN=Object.fromEntries(F.map(f=>[f[0],f])),DIR={egg:'яичное',meat:'мясное'};
const n0=v=>v==null||v===''?'':num(v);
const capText=o=>o.kind==='poultry'?(o.direction==='egg'?(o.eggs!=null?num(o.eggs)+' шт. яиц/год':''):(o.tons!=null?num(o.tons)+' т мяса/год':'')):(o.tons!=null?num(o.tons)+(o.kind==='dairy'?' т молока/год':' т мяса/год'):'');
const kindBadge=o=>`<span class="kd" style="--c:${KN[o.kind][3]}">${KN[o.kind][2]}</span>${o.kind==='poultry'&&o.direction?` <span class="small mut">${DIR[o.direction]}</span>`:''}`;
$('kindseg').innerHTML=F.map(([k,n,s,c],i)=>`<label style="--c:${c}"><input type="radio" name="kind" value="${k}"${i?'':' checked'}> ${s} <span class="small mut">${n}</span></label>`).join('');
const kindVal=()=>(document.querySelector('input[name=kind]:checked')||{}).value||'dairy';
const dirVal=()=>(document.querySelector('input[name=dir]:checked')||{}).value||'egg';
function applyKind(){
  const k=kindVal(),p=k==='poultry',egg=p&&dirVal()==='egg';
  $('w-dir').hidden=!p;$('w-heads').hidden=p;$('w-tons').hidden=egg;$('w-eggs').hidden=!egg;
  $('o-heads-l').textContent=k==='dairy'?'Поголовье КРС, голов':'Поголовье на откорме (единовременно), голов';
  $('o-tons-l').textContent=k==='dairy'?'Проектная мощность по молоку, тонн в год':k==='feedlot'?'Проектная мощность, тонн мяса в год':'Мощность, тонн мяса в год';
}
$('kindseg').addEventListener('change',applyKind);$('w-dir').addEventListener('change',applyKind);applyKind();

/* ---------- map ---------- */
const NS='http://www.w3.org/2000/svg',svg=$('map'),MW=KZMAP.w,MH=KZMAP.h;
let vb=[0,0,MW,MH],anim=0;
svg.setAttribute('viewBox',vb.join(' '));
const gP=document.createElementNS(NS,'g'),gL=document.createElementNS(NS,'g');svg.append(gP,gL);
const P={},L={},BB={};
for(const [k] of REGIONS){
  const r=KZMAP.regions[k];if(!r)continue;
  const p=document.createElementNS(NS,'path');p.setAttribute('d',r.d);p.dataset.k=k;
  const t=document.createElementNS(NS,'title');t.textContent=RN[k];p.append(t);
  gP.append(p);P[k]=p;
}
for(const [k] of REGIONS){
  const r=KZMAP.regions[k];if(!r)continue;
  if(CITY[k]){const c=document.createElementNS(NS,'circle');c.setAttribute('class','city');c.setAttribute('cx',r.c[0]);c.setAttribute('cy',r.c[1]);c.setAttribute('r',4);gL.append(c)}
  const g=document.createElementNS(NS,'text');g.setAttribute('class','lb');g.setAttribute('text-anchor','middle');
  const [x,y]=LBL[k]||r.c;g.setAttribute('x',x);g.setAttribute('y',y);g.dataset.x=x;g.dataset.y=y;gL.append(g);L[k]=g;
}
gP.addEventListener('click',e=>{const p=e.target.closest('path');if(p)select(sel===p.dataset.k?'':p.dataset.k)});
function bbox(k){if(!BB[k])BB[k]=P[k].getBBox();return BB[k]}
function zoomTo(k){
  let t=[0,0,MW,MH];
  if(k&&P[k]){const b=bbox(k),pad=Math.max(b.width,b.height)*.35+30;let w=b.width+pad*2,h=b.height+pad*2;const ar=MW/MH;if(w/h>ar)h=w/ar;else w=h*ar;t=[b.x+b.width/2-w/2,b.y+b.height/2-h/2,w,h]}
  const from=vb.slice(),t0=performance.now(),dur=matchMedia('(prefers-reduced-motion: reduce)').matches?0:450;
  cancelAnimationFrame(anim);
  const step=now=>{const q=dur?Math.min(1,(now-t0)/dur):1,e=1-(1-q)**3;vb=from.map((v,i)=>v+(t[i]-v)*e);svg.setAttribute('viewBox',vb.join(' '));sizeLabels();if(q<1)anim=requestAnimationFrame(step)};
  anim=requestAnimationFrame(step);
  svg.classList.toggle('zoomed',!!k);
}
function sizeLabels(){const cw=svg.clientWidth||MW,small=cw<600,u=vb[2]/cw,fs=(small?9:12.5)*u;svg.classList.toggle('small',small&&!sel);for(const k in L){const g=L[k];g.style.fontSize=fs+'px';g.style.strokeWidth=3*u+'px';g.querySelectorAll('tspan.l2').forEach(t=>t.setAttribute('dy',small&&!sel?0:fs*1.15))}for(const c of svg.querySelectorAll('circle.city'))c.setAttribute('r',4*u)}
new ResizeObserver(()=>sizeLabels()).observe(svg);
function drawMap(){
  const col=M.find(m=>m[0]===metric)[2];
  const max=Math.max(1,...REGIONS.map(([k])=>val(data[k],metric)));
  for(const [k] of REGIONS){
    const p=P[k];if(!p)continue;const d=data[k],v=val(d,metric);
    p.style.fill=d?`color-mix(in srgb, ${col} ${Math.round(14+80*Math.sqrt(v/max))}%, var(--empty))`:'var(--nodata)';
    p.classList.toggle('sel',k===sel);
    p.querySelector('title').textContent=RN[k]+(d?`: МТФ ${num(d.dairy)}, откорм ${num(d.feedlot)}, ПФ ${num(d.poultry)}`:': нет данных');
    const g=L[k],x=g.dataset.x;
    const nums=!d?`<tspan class="v" fill="var(--mut)">нет данных</tspan>`:metric==='sum'?F.map(([f,,,c],i)=>`<tspan class="v" fill="${c}">${i?' · ':''}${num(d[f])}</tspan>`).join(''):`<tspan class="v" fill="${col}">${num(d[metric])}</tspan>`;
    g.innerHTML=`<tspan class="nm" x="${x}">${esc(RS[k])}</tspan><tspan class="l2" x="${x}" dy="13">${nums}</tspan>`;
  }
  $('legend').innerHTML=`<span style="--mc:${col}">0 <i></i> ${num(max)}</span><span><em></em> нет данных</span>`+(metric==='sum'?F.map(([,,s,c])=>`<span style="color:${c};font-weight:700">● ${s}</span>`).join(''):'');
  $('mapTitle').textContent=(sel?RN[sel]:'Республика Казахстан')+': '+(metric==='sum'?'все объекты':M.find(m=>m[0]===metric)[1]);
  sizeLabels();
}

/* ---------- dashboard ---------- */
function totals(){const t={dairy:0,feedlot:0,poultry:0,sum:0};for(const [k] of REGIONS){const d=data[k];if(!d)continue;for(const f of ['dairy','feedlot','poultry','sum'])t[f]+=val(d,f)}return t}
function select(k){sel=k||'';$('dreg').value=sel;zoomTo(sel);renderDash()}
$('dreg').onchange=()=>select($('dreg').value);
$('mseg').onclick=e=>{const b=e.target.closest('button');if(!b)return;setMetric(b.dataset.m)};
function setMetric(m){metric=m;for(const b of $('mseg').children)b.setAttribute('aria-pressed',b.dataset.m===m);renderDash()}

const sumF=(r,f,cond)=>farms.filter(o=>(!r||o.region===r)&&cond(o)).reduce((t,o)=>t+(+o[f]||0),0);
function kpiCap(r,k){
  const L=[];
  if(k==='poultry'){
    const ne=farms.filter(o=>(!r||o.region===r)&&o.kind==='poultry'&&o.direction==='egg').length,nm=farms.filter(o=>(!r||o.region===r)&&o.kind==='poultry'&&o.direction==='meat').length;
    const e=sumF(r,'eggs',o=>o.kind==='poultry'&&o.direction==='egg'),t=sumF(r,'tons',o=>o.kind==='poultry'&&o.direction==='meat');
    if(ne)L.push(`яичных ${ne}${e?': '+num(Math.round(e/1e5)/10)+' млн шт./год':''}`);
    if(nm)L.push(`мясных ${nm}${t?': '+num(Math.round(t))+' т/год':''}`);
  }else{
    const hd=sumF(r,'heads',o=>o.kind===k),t=sumF(r,'tons',o=>o.kind===k);
    if(hd)L.push('поголовье: '+num(hd)+' гол.');
    if(t)L.push((k==='dairy'?'молоко: ':'мясо: ')+num(Math.round(t))+' т/год');
  }
  return L.map(x=>'<br>'+x).join('');
}
function renderDash(){
  if(!canAll())return;
  const T=totals(),d=sel?data[sel]:null,now=Date.now();
  const filled=REGIONS.filter(([k])=>data[k]).length;
  const last=REGIONS.reduce((m,[k])=>data[k]&&data[k].updated_at>m?data[k].updated_at:m,'');
  $('upd').textContent='Последнее обновление: '+dt(last);
  const src=sel?d:T;
  $('kpis').innerHTML=F.map(([k,n,,c])=>`<button type="button" class="kpi" data-m="${k}" style="--c:${c}" aria-pressed="${metric===k}"><span>${n}</span><b>${sel&&!d?'—':num(val(src,k))}</b><small>${sel?(d&&T[k]?Math.round(val(d,k)/T[k]*100)+'% от РК':'нет данных'):'хозяйств по республике'}${kpiCap(sel,k)}</small></button>`).join('')+
    (sel?`<div class="kpi st"><span>Обновлено</span><b style="font-size:24px">${d?esc(dd(d.updated_at)):'—'}</b><small>${d?(now-new Date(d.updated_at)>30*DAY?'данные старше 30 дней':esc(d.person||'')):'регион ещё не сдал данные'}</small></div>`
        :`<div class="kpi st"><span>Регионов сдали данные</span><b>${filled} / ${REGIONS.length}</b><small>${REGIONS.length-filled?'не сдали: '+(REGIONS.length-filled):'все регионы сдали'}</small></div>`);
  drawMap();renderSide();renderTable();renderLog();
}
$('kpis').onclick=e=>{const b=e.target.closest('button[data-m]');if(b)setMetric(metric===b.dataset.m?'sum':b.dataset.m)};

function renderSide(){
  const T=totals();
  if(!sel){
    const k=metric,rows=REGIONS.map(([r])=>({r,d:data[r]})).sort((a,b)=>val(b.d,k)-val(a.d,k)),mx=Math.max(1,...rows.map(x=>val(x.d,k)));
    const filled=rows.filter(x=>x.d).length;
    $('side').innerHTML=`<h2>Республика Казахстан</h2><p class="small mut" style="margin:0">Сдали данные ${filled} из ${REGIONS.length} регионов</p>
      <div class="big3">${F.map(([f,,s,c])=>`<div style="--c:${c}"><b>${num(T[f])}</b><span>${s}</span></div>`).join('')}</div>
      <h3>Рейтинг регионов: ${k==='sum'?'все объекты':esc(M.find(m=>m[0]===k)[1])}</h3>
      <div class="rank">${rows.map(x=>`<button type="button" data-r="${x.r}" title="${esc(RN[x.r])}"><span>${esc(RS[x.r])}</span><span class="bar">${!x.d?'':k==='sum'?F.map(([f,,,c])=>`<i style="width:${val(x.d,f)/mx*100}%;background:${c}"></i>`).join(''):`<i style="width:${val(x.d,k)/mx*100}%;background:${M.find(m=>m[0]===k)[2]}"></i>`}</span><b>${x.d?num(val(x.d,k)):'—'}</b></button>`).join('')}</div>`;
    return;
  }
  const d=data[sel],h=logs.filter(l=>l.region===sel).slice(0,10);
  $('side').innerHTML=`<h2>${esc(RN[sel])}</h2>
    <p style="margin:0">${!d?'<span class="tag no">данные не сданы</span>':`<span class="tag ${Date.now()-new Date(d.updated_at)>30*DAY?'old':'ok'}">обновлено ${esc(dt(d.updated_at))}</span>`}</p>
    <div class="big3">${F.map(([f,,s,c])=>`<div style="--c:${c}"><b>${d?num(d[f]):'—'}</b><span>${s}${d&&T[f]?' · '+Math.round(d[f]/T[f]*100)+'% РК':''}</span></div>`).join('')}</div>
    ${d?`<div class="facts"><div><span class="mut">Ответственный:</span> ${esc(d.person||'—')}</div><div><span class="mut">Телефон:</span> ${esc(d.phone||'—')}</div><div><span class="mut">Аккаунт:</span> ${esc(login(d.updated_by_email)||'—')}</div>${d.comment?`<div><span class="mut">Комментарий:</span> ${esc(d.comment)}</div>`:''}</div>`:''}
    <h3 style="margin-top:14px">По районам</h3>${distTable(sel)}
    <h3>Последние изменения</h3>
    <div class="hist">${h.length?h.map(l=>`<div><b>${esc(dt(l.at))}</b><br>${logText(l)}<br><span class="mut">${esc(l.person||login(l.by_email))}</span></div>`).join(''):'<span class="mut">Изменений пока нет.</span>'}</div>
    <p><button class="btn2" type="button" id="back">← Вся республика</button></p>`;
  $('back').onclick=()=>select('');
}
$('side').addEventListener('click',e=>{const b=e.target.closest('button[data-r]');if(b)select(b.dataset.r)});

function renderTable(){
  const now=Date.now(),T=totals();
  const rows=REGIONS.map(([k,n])=>({k,n,d:data[k]}));
  rows.sort((a,b)=>{let x,y;if(sortK==='n'){x=a.n;y=b.n;return x.localeCompare(y,'ru')*sortD}if(sortK==='at'){x=a.d?.updated_at||'';y=b.d?.updated_at||'';return (x<y?-1:x>y?1:0)*sortD}return (val(a.d,sortK)-val(b.d,sortK))*sortD||a.n.localeCompare(b.n,'ru')});
  const tb=$('tbl');
  tb.tBodies[0].innerHTML=rows.map(r=>{const d=r.d;const st=!d?'<span class="tag no">не сдано</span>':`<span class="tag ${now-new Date(d.updated_at)>30*DAY?'old':'ok'}">${esc(dd(d.updated_at))}</span>`;
    return `<tr class="click${r.k===sel?' on':''}" data-r="${r.k}"><td><b>${esc(r.n)}</b></td><td class="n">${d?num(d.dairy):'—'}</td><td class="n">${d?num(d.feedlot):'—'}</td><td class="n">${d?num(d.poultry):'—'}</td><td class="n"><b>${d?num(val(d,'sum')):'—'}</b></td><td>${st}</td><td>${d?esc(d.person||'—')+(d.phone?'<br><span class="small mut">'+esc(d.phone)+'</span>':''):''}</td></tr>`}).join('');
  tb.tFoot.innerHTML=`<tr><td>Итого по РК</td><td class="n">${num(T.dairy)}</td><td class="n">${num(T.feedlot)}</td><td class="n">${num(T.poultry)}</td><td class="n">${num(T.sum)}</td><td></td><td></td></tr>`;
  for(const th of tb.tHead.rows[0].cells){const s=th.dataset.s;if(!s)continue;th.textContent=th.textContent.replace(/ [▲▼]$/,'')+(s===sortK?(sortD>0?' ▲':' ▼'):'')}
}
$('tbl').tHead.onclick=e=>{const th=e.target.closest('th[data-s]');if(!th)return;const s=th.dataset.s;if(sortK===s)sortD=-sortD;else{sortK=s;sortD=s==='n'?1:-1}renderTable()};
$('tbl').tBodies[0].onclick=e=>{const tr=e.target.closest('tr[data-r]');if(!tr)return;select(tr.dataset.r);$('map').scrollIntoView({behavior:'smooth',block:'center'})};

const OPN={insert:'добавлено',update:'изменено',delete:'удалено'};
const logText=l=>`${OPN[l.op]||l.op}: ${esc(KN[l.kind]?.[2]||'')} ${esc(l.name||'')}${l.district?' <span class="mut">('+esc(l.district)+')</span>':''}`;
function renderLog(){
  const L2=(sel?logs.filter(l=>l.region===sel):logs).slice(0,100);
  $('log').tBodies[0].innerHTML=L2.length?L2.map(l=>`<tr><td>${esc(dt(l.at))}</td><td>${esc(RS[l.region]||l.region)}</td><td>${logText(l)}</td><td>${esc(l.person||'—')}<br><span class="small mut">${esc(l.phone||'')} ${esc(login(l.by_email))}</span></td></tr>`).join(''):'<tr><td colspan="4" class="mut">Изменений пока нет.</td></tr>';
  renderObjs();
}
function objRow(o,withRegion){return `<tr>${withRegion?`<td>${esc(RS[o.region]||o.region)}</td>`:''}<td>${esc(o.district)}</td><td>${kindBadge(o)}</td><td><b>${esc(o.name)}</b></td><td>${esc(o.bin||'—')}</td><td class="n">${o.heads==null?'—':num(o.heads)}</td><td class="n">${esc(capText(o))||'—'}</td><td>${esc(ST[o.status]||o.status)}</td><td>${o.commissioned?esc(dd(o.commissioned)):'—'}</td><td class="small">${esc(dd(o.updated_at))}</td></tr>`}
const match=(o,q)=>!q||[o.district,o.name,o.bin,RN[o.region]].some(x=>String(x||'').toLowerCase().includes(q));
function curObjs(){const q=$('objq').value.trim().toLowerCase();return farms.filter(o=>(!sel||o.region===sel)&&(metric==='sum'||o.kind===metric)&&match(o,q)).sort((a,b)=>(RN[a.region]||'').localeCompare(RN[b.region]||'','ru')||a.district.localeCompare(b.district,'ru')||a.kind.localeCompare(b.kind)||a.name.localeCompare(b.name,'ru'))}
function renderObjs(){
  const list=curObjs();
  $('objTitle').textContent=`Хозяйства: ${sel?RN[sel]:'вся республика'}${metric==='sum'?'':' · '+M.find(m=>m[0]===metric)[1]} (${list.length})`;
  $('objs').tBodies[0].innerHTML=list.length?list.slice(0,1000).map(o=>objRow(o,true)).join(''):'<tr><td colspan="10" class="mut">Хозяйств не найдено.</td></tr>';
}
$('objq').addEventListener('input',renderObjs);
$('copyObj').onclick=async()=>{
  const rows=[['Регион','Район','Вид','Направление','Наименование','БИН','Поголовье, гол.','Мощность, т/год','Мощность, шт. яиц/год','Статус','Дата ввода','Обновлено','Заполнял','Телефон'].join('\t')];
  for(const o of curObjs())rows.push([RN[o.region]||o.region,o.district,KN[o.kind][1],DIR[o.direction]||'',o.name,o.bin?'="'+o.bin+'"':'',o.heads??'',o.tons!=null?String(o.tons).replace('.',','):'',o.eggs??'',ST[o.status]||o.status,o.commissioned?dd(o.commissioned):'',dt(o.updated_at),o.person||'',o.phone||''].join('\t'));
  try{await navigator.clipboard.writeText(rows.join('\n'));$('copyObjMsg').textContent='Скопировано, вставьте в Excel (Ctrl+V).'}catch(e){$('copyObjMsg').textContent='Браузер не разрешил копирование.'}
};

$('copy').onclick=async()=>{
  const lines=[['Регион','МТФ','Откормочные площадки','Птицефабрики','Всего','Обновлено','Ответственный','Телефон'].join('\t')];
  const t=totals();
  for(const [k,n] of REGIONS){const d=data[k];lines.push([n,d?.dairy??'',d?.feedlot??'',d?.poultry??'',d?val(d,'sum'):'',d?dt(d.updated_at):'не сдано',d?.person||'',d?.phone||''].join('\t'))}
  lines.push(['Итого по РК',t.dairy,t.feedlot,t.poultry,t.sum,'','',''].join('\t'));
  try{await navigator.clipboard.writeText(lines.join('\n'));$('copymsg').textContent='Скопировано, вставьте в Excel (Ctrl+V).'}catch(e){$('copymsg').textContent='Браузер не разрешил копирование.'}
};

/* ---------- auth & data ---------- */
$('lf').addEventListener('submit',async e=>{
  e.preventDefault();$('lbtn').disabled=true;$('lmsg').className='msg';$('lmsg').textContent='Вход…';
  const lg=$('em').value.trim().toLowerCase();
  const {error}=await sb.auth.signInWithPassword({email:lg.includes('@')?lg:lg+'@oblasti.local',password:$('pw').value});
  $('lbtn').disabled=false;
  if(error){$('lmsg').className='msg bad';$('lmsg').textContent=/confirm/i.test(error.message)?'Email ещё не подтверждён: откройте письмо, которое пришло при регистрации.':'Неверный логин или пароль.';return}
  $('lmsg').textContent='';start();
});
const REGOPTS='<option value="">— выберите —</option><optgroup label="Области">'+REGIONS.filter(r=>!CITY[r[0]]).map(([k,n])=>`<option value="${k}">${esc(n)}</option>`).join('')+'</optgroup><optgroup label="Города республиканского значения">'+REGIONS.filter(r=>CITY[r[0]]).map(([k,n])=>`<option value="${k}">${esc(n)}</option>`).join('')+'</optgroup>';
$('s-reg').innerHTML=REGOPTS;
function authTab(up){$('lf').hidden=up;$('sf').hidden=!up;$('a-in').setAttribute('aria-selected',!up);$('a-up').setAttribute('aria-selected',up);(up?$('s-reg'):$('em')).focus()}
$('a-in').onclick=()=>authTab(false);$('a-up').onclick=()=>authTab(true);$('go-up').onclick=()=>authTab(true);
$('sf').addEventListener('submit',async e=>{
  e.preventDefault();const m=$('smsg');m.className='msg bad';
  if(!$('s-reg').value){m.textContent='Выберите область или город.';return}
  if($('s-pw').value!==$('s-pw2').value){m.textContent='Пароли не совпадают.';return}
  $('sbtn').disabled=true;m.className='msg';m.textContent='Регистрация…';
  const email=$('s-em').value.trim();
  const {data:r,error}=await sb.auth.signUp({email,password:$('s-pw').value,options:{emailRedirectTo:location.origin,data:{full_name:$('s-name').value.trim(),phone:$('s-phone').value.trim(),region:$('s-reg').value}}});
  $('sbtn').disabled=false;
  if(error){m.className='msg bad';m.textContent=/registered|exists/i.test(error.message)?'Этот email уже зарегистрирован. Войдите на вкладке «Вход».':/password/i.test(error.message)?'Слишком простой пароль: не меньше 6 символов.':/rate|limit/i.test(error.message)?'Слишком много регистраций подряд, попробуйте через час.':'Не удалось зарегистрироваться: '+error.message;return}
  if(r.session){m.textContent='';$('sf').reset();start();return}
  if(r.user&&!(r.user.identities||[]).length){m.className='msg bad';m.textContent='Этот email уже зарегистрирован. Войдите на вкладке «Вход».';return}
  m.className='msg ok';m.textContent='Готово! На '+email+' отправлено письмо: откройте его и подтвердите email, затем войдите.';$('sf').reset();
});
$('logout').onclick=async()=>{await sb.auth.signOut();location.reload()};
$('t-dash').onclick=()=>{show('dash');loadAll()};
$('t-form').onclick=()=>show('form');
$('t-users').onclick=()=>{show('users');loadUsers()};
$('refresh').onclick=()=>loadAll();

async function start(){
  const {data:{session}}=await sb.auth.getSession();
  if(!session){show('login');$('who').hidden=$('nav').hidden=true;return}
  me=session.user;
  const {data:p,error}=await sb.from('profiles').select('*').eq('id',me.id).maybeSingle();
  if(error){status('Ошибка загрузки профиля: '+error.message);return}
  profile=p||{is_admin:false,region:null};
  $('who').hidden=false;$('whoText').textContent=login(me.email)+(profile.is_admin?' · администратор':profile.is_viewer?' · руководство, только просмотр':profile.region?' · '+(RN[profile.region]||profile.region):'');
  if(!canAll()&&!profile.region){
    const rq=profile.requested_region;
    $('nrtext').innerHTML=rq?`<b>Заявка отправлена.</b> Вы зарегистрировались как сотрудник: <b>${esc(RN[rq]||rq)}</b>. Администратор должен подтвердить заявку, после этого обновите страницу, и откроется форма ввода данных.`:'<b>Вам ещё не назначена область.</b> Попросите администратора привязать ваш аккаунт к области, затем обновите страницу.';
    show('noregion');return}
  $('nav').hidden=false;$('navgap').hidden=true;
  $('t-dash').hidden=!canAll();$('t-users').hidden=!profile.is_admin;$('t-form').hidden=!!profile.is_viewer&&!profile.is_admin;
  if(!profile.is_admin){$('reg').value=profile.region||'';$('reg').disabled=true}
  show(canAll()?'dash':'form');
  if(profile.is_admin)loadUsers();
  await loadAll();
}

function distTable(r){
  const by={};for(const o of farms)if(o.region===r){const d=by[o.district]||(by[o.district]={dairy:0,feedlot:0,poultry:0});d[o.kind]++}
  const ks=Object.keys(by).sort((a,b)=>a.localeCompare(b,'ru'));
  if(!ks.length)return '<p class="mut small">Хозяйства ещё не внесены.</p>';
  return `<div class="scroll"><table class="dtab"><thead><tr><th>Район</th>${F.map(f=>`<th class="n">${f[2]}</th>`).join('')}</tr></thead><tbody>${ks.map(k=>`<tr><td>${esc(k)}</td>${F.map(([f])=>`<td class="n">${by[k][f]||'—'}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}
async function loadAll(){
  const [a,b]=await Promise.all([sb.from('farms').select('*').order('id').limit(10000),sb.from('farm_log').select('*').order('at',{ascending:false}).limit(1000)]);
  if(a.error||b.error){status('Не удалось загрузить данные: '+(a.error||b.error).message);return}
  status('');farms=a.data.filter(o=>RN[o.region]&&KN[o.kind]);logs=b.data;
  data={};
  for(const o of farms){
    const d=data[o.region]||(data[o.region]={region:o.region,dairy:0,feedlot:0,poultry:0,updated_at:'',person:'',phone:'',updated_by_email:''});
    d[o.kind]++;
    if(o.updated_at>d.updated_at){d.updated_at=o.updated_at;d.person=o.person;d.phone=o.phone;d.updated_by_email=o.updated_by_email}
  }
  fillForm();renderDash();
}

/* ---------- ввод хозяйств ---------- */
let editId=null;
for(const id of ['person','phone'])$(id).value=localStorage.getItem('f-'+id)||'';
function fillForm(){
  const r=$('reg').value,mine=farms.filter(o=>o.region===r);
  $('dlist').innerHTML=[...new Set(mine.map(o=>o.district))].sort((a,b)=>a.localeCompare(b,'ru')).map(d=>`<option value="${esc(d)}">`).join('');
  if(!r){$('cur').textContent='Выберите регион.';$('rhist').textContent='—';$('mylist').textContent='Выберите регион.';$('regcounts').innerHTML='';return}
  const c={dairy:0,feedlot:0,poultry:0};for(const o of mine)c[o.kind]++;
  $('regcounts').innerHTML=`<span class="mut">Внесено по региону «${esc(RN[r])}»:</span>`+F.map(([k,,s,col])=>`<span><span class="kd" style="--c:${col}">${s}</span> <b>${c[k]}</b></span>`).join('');
  $('cur').innerHTML=distTable(r);
  const h=logs.filter(l=>l.region===r).slice(0,10);
  $('rhist').innerHTML=h.length?h.map(l=>`<div><b>${esc(dt(l.at))}</b><br>${logText(l)}<br>${esc(l.person||login(l.by_email))}</div>`).join(''):'Изменений пока нет.';
  renderMine();
}
function renderMine(){
  const r=$('reg').value,q=$('myq').value.trim().toLowerCase();
  const mine=farms.filter(o=>o.region===r&&match(o,q));
  if(!mine.length){$('mylist').innerHTML='<p class="mut">'+(q?'Ничего не найдено.':'Пока ничего не внесено. Заполните форму выше и нажмите «Добавить хозяйство».')+'</p>';return}
  const by={};for(const o of mine)(by[o.district]||(by[o.district]=[])).push(o);
  $('mylist').classList.remove('mut');
  $('mylist').innerHTML=Object.keys(by).sort((a,b)=>a.localeCompare(b,'ru')).map(d=>`<div class="dgroup"><h4>${esc(d)} <span class="small mut">(${by[d].length})</span></h4><div class="scroll"><table class="stack"><thead><tr><th>Вид</th><th>Наименование</th><th>БИН</th><th class="n">Поголовье, гол.</th><th class="n">Мощность</th><th>Статус</th><th>Дата ввода</th><th></th></tr></thead><tbody>${by[d].sort((a,b)=>a.kind.localeCompare(b.kind)||a.name.localeCompare(b.name,'ru')).map(o=>`<tr><td>${kindBadge(o)}</td><td><b>${esc(o.name)}</b></td><td>${esc(o.bin||'—')}</td><td class="n">${o.heads==null?'—':num(o.heads)}</td><td class="n">${esc(capText(o))||'—'}</td><td>${esc(ST[o.status]||o.status)}</td><td>${o.commissioned?esc(dd(o.commissioned)):'—'}</td><td style="white-space:nowrap"><button type="button" class="rowbtn" data-edit="${o.id}">Изменить</button> <button type="button" class="rowbtn del" data-del="${o.id}">Удалить</button></td></tr>`).join('')}</tbody></table></div></div>`).join('');
}
$('myq').addEventListener('input',renderMine);
function resetForm(keepDistrict){
  const d=$('o-district').value;editId=null;
  for(const id of ['o-name','o-bin','o-heads','o-tons','o-eggs','o-date'])$(id).value='';
  $('o-status').value='active';if(!keepDistrict)$('o-district').value='';else $('o-district').value=d;
  $('ftitle').textContent='Добавить хозяйство';$('save').textContent='Добавить хозяйство';$('cancelEdit').hidden=true;
}
$('cancelEdit').onclick=()=>{resetForm(false);$('msg').textContent=''};
$('mylist').addEventListener('click',async e=>{
  const ed=e.target.closest('[data-edit]'),dl=e.target.closest('[data-del]');
  if(ed){const o=farms.find(x=>x.id==ed.dataset.edit);if(!o)return;editId=o.id;
    document.querySelector(`input[name=kind][value=${o.kind}]`).checked=true;if(o.direction)document.querySelector(`input[name=dir][value=${o.direction}]`).checked=true;applyKind();
    $('o-district').value=o.district;$('o-name').value=o.name;$('o-bin').value=o.bin||'';$('o-heads').value=o.heads??'';$('o-tons').value=o.tons!=null?String(o.tons).replace('.',','):'';$('o-eggs').value=o.eggs??'';$('o-status').value=o.status;$('o-date').value=o.commissioned||'';
    $('ftitle').textContent='Изменить хозяйство';$('save').textContent='Сохранить изменения';$('cancelEdit').hidden=false;$('msg').textContent='';
    $('f').scrollIntoView({behavior:'smooth',block:'start'});$('o-name').focus({preventScroll:true});return}
  if(dl){const o=farms.find(x=>x.id==dl.dataset.del);if(!o)return;
    if(!confirm(`Удалить «${o.name}» (${o.district}) из списка?`))return;
    const {error}=await sb.from('farms').delete().eq('id',o.id);
    $('msg').className='msg '+(error?'bad':'ok');$('msg').textContent=error?'Не удалось удалить: '+error.message:'Удалено: '+o.name;
    if(editId===o.id)resetForm(true);await loadAll();}
});
$('reg').addEventListener('change',()=>{$('msg').textContent='';resetForm(false);fillForm()});
for(const id of ['person','phone'])$(id).addEventListener('change',()=>localStorage.setItem('f-'+id,$(id).value.trim()));

$('f').addEventListener('submit',async e=>{
  e.preventDefault();
  const m=$('msg');m.className='msg bad';
  const r=$('reg').value,bad=(t,id)=>{m.textContent=t;if(id)$(id).focus()};
  if(!r)return bad('Выберите регион.','reg');
  const person=$('person').value.trim(),phone=$('phone').value.trim();
  if(!person)return bad('Укажите фамилию и имя заполняющего (вверху страницы).','person');
  if(!phone)return bad('Укажите номер телефона (вверху страницы).','phone');
  const district=$('o-district').value.trim(),name=$('o-name').value.trim(),bin=$('o-bin').value.replace(/\s/g,'');
  if(!district)return bad('Укажите район.','o-district');
  if(!name)return bad('Укажите наименование хозяйства.','o-name');
  if(bin&&!/^\d{12}$/.test(bin))return bad('БИН должен состоять из 12 цифр.','o-bin');
  const k=kindVal(),dir=k==='poultry'?dirVal():null,egg=dir==='egg';
  const sp=id=>$(id).value.replace(/[\s\u00a0]/g,'');
  const heads=k==='poultry'?'':sp('o-heads'),tons=egg?'':sp('o-tons').replace(',','.'),eggs=egg?sp('o-eggs'):'';
  if(heads&&!/^\d+$/.test(heads))return bad('Поголовье: целое число голов.','o-heads');
  if(tons&&!/^\d+(\.\d{1,2})?$/.test(tons))return bad('Мощность в тоннах: число, например 1200 или 1200,5.','o-tons');
  if(eggs&&!/^\d+$/.test(eggs))return bad('Мощность: целое число штук яиц в год.','o-eggs');
  const dup=farms.find(o=>o.region===r&&o.id!==editId&&((bin&&o.bin===bin&&o.kind===kindVal())||(o.name.toLowerCase()===name.toLowerCase()&&o.district.toLowerCase()===district.toLowerCase()&&o.kind===kindVal())));
  if(dup&&!confirm(`Похожее хозяйство уже есть: «${dup.name}» (${dup.district}). Всё равно сохранить?`))return;
  const row={region:r,district,kind:k,direction:dir,name,bin:bin||null,heads:heads===''?null:+heads,tons:tons===''?null:+tons,eggs:eggs===''?null:+eggs,status:$('o-status').value,commissioned:$('o-date').value||null,person,phone};
  localStorage.setItem('f-person',person);localStorage.setItem('f-phone',phone);
  $('save').disabled=true;m.className='msg';m.textContent='Сохранение…';
  const {error}=editId?await sb.from('farms').update(row).eq('id',editId):await sb.from('farms').insert(row);
  $('save').disabled=false;
  if(error){m.className='msg bad';m.textContent=/row-level|policy/i.test(error.message)?'Нет прав на запись по этому региону.':'Не удалось сохранить: '+error.message;return}
  m.className='msg ok';m.textContent=(editId?'Изменения сохранены: ':'Добавлено: ')+name+'. Можно вносить следующее хозяйство.';
  resetForm(true);await loadAll();$('o-name').focus();
});

async function loadUsers(){
  const {data:u,error}=await sb.from('profiles').select('*');
  if(error){status('Не удалось загрузить пользователей: '+error.message);return}
  const pend=x=>!x.is_admin&&!x.region&&x.requested_region;
  u.sort((a,b)=>(pend(b)?1:0)-(pend(a)?1:0)||String(b.created_at||'').localeCompare(String(a.created_at||'')));
  const np=u.filter(pend).length;$('pend').hidden=!np;$('pend').textContent=np;
  const opts=r=>'<option value="">— не назначен —</option>'+REGIONS.map(([k,n])=>`<option value="${k}"${k===r?' selected':''}>${esc(n)}</option>`).join('');
  $('users').tBodies[0].innerHTML=u.map(x=>`<tr data-id="${esc(x.id)}"${pend(x)?' class="on"':''}><td><b>${esc(x.full_name||'—')}</b><br><span class="small">${esc(login(x.email))}</span>${x.is_viewer?' <span class="tag ok">только просмотр</span>':''}${x.phone?'<br><span class="small mut">'+esc(x.phone)+'</span>':''}</td><td>${x.requested_region?esc(RN[x.requested_region]||x.requested_region)+'<br><span class="small mut">'+esc(dd(x.created_at))+'</span>':'—'}</td><td><select class="ur" aria-label="Регион">${opts(x.region)}</select>${pend(x)&&RN[x.requested_region]?`<br><button type="button" class="ok2" data-ok="${esc(x.requested_region)}" style="margin-top:6px">Подтвердить</button>`:''}</td><td><input type="checkbox" class="ua" aria-label="Администратор"${x.is_admin?' checked':''}${x.id===me.id?' disabled':''}></td><td class="small us"></td></tr>`).join('')||'<tr><td colspan="5" class="mut">Пользователей пока нет.</td></tr>';
}
async function saveUser(tr,reload){
  const s=tr.querySelector('.us');s.textContent='Сохранение…';
  const {error}=await sb.from('profiles').update({region:tr.querySelector('.ur').value||null,is_admin:tr.querySelector('.ua').checked}).eq('id',tr.dataset.id);
  s.textContent=error?'Ошибка: '+error.message:'Сохранено';
  if(!error&&reload)loadUsers();
}
$('users').addEventListener('change',e=>{const tr=e.target.closest('tr');if(tr)saveUser(tr,true)});
$('users').addEventListener('click',e=>{const b=e.target.closest('button[data-ok]');if(!b)return;const tr=b.closest('tr');tr.querySelector('.ur').value=b.dataset.ok;saveUser(tr,true)});

start();
}
}
