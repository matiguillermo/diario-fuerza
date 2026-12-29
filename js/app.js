import { uid, clone, pad, keyOf, addDays, wdOf, num, fmt, norm, work, planned, vol, isPerf, isTodo, isWork, isBw, bwAt, best, prevSet, goalSnap, goalMark, goalTxt, goalSets, goalMet, dayOf as dayIn, planFor, stepOf, suggestAll, nextSet } from './calc.js';
import { rep, X, defaultRoutine, defaultProfile, carryGoals, REFS, refMatch, FOODS, MEALS, makeBackup, readBackup, mergeData, replaceData, setsCsv, foodCsv } from './data.js';
import { Store, persist } from './store.js';

const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const todayKey=()=>keyOf(new Date());
const cap=s=>s.charAt(0).toUpperCase()+s.slice(1);
const longDate=k=>cap(new Date(k+'T12:00:00').toLocaleDateString('es-CL',{weekday:'long',day:'numeric',month:'long'}));
const shortDate=k=>new Date(k+'T12:00:00').toLocaleDateString('es-CL',{day:'numeric',month:'short'}).replace('.','');
const DAYS=['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'],TAGS=['N','T','B','C'];

/* ---------- estado ---------- */
const S={tab:'hoy',date:todayKey(),foodDate:todayKey(),progEx:null,openDay:null,openEx:null,loaded:false,
 profile:defaultProfile(),routine:defaultRoutine(),sessions:{},drafts:{},food:{},body:{},meta:{},prev:null};

/* ---------- guardado ---------- */
let bad=false;
const setStatus=k=>{const e=$('#save');e.textContent={saving:'Guardando…',saved:'Guardado',error:'No se pudo guardar'}[k]||'';e.className='save'+(k==='error'?' err':'');
 if(k==='error')banner('No se pudo guardar el último cambio. Exporta un respaldo antes de cerrar la app.','<button class="btn small" data-act="data">Respaldo</button>');else if(k==='saved'&&bad)banner('');bad=k==='error'};
const store=new Store({onStatus:setStatus,onRemote:()=>reload()});
const getData=(kind,id)=>kind==='profile'?S.profile:kind==='routine'?S.routine:kind==='meta'?S.meta:S[kind][id]??null;
const setData=(kind,id,v)=>{if(kind==='profile'||kind==='routine')S[kind]=v;else if(v==null)delete S[kind][id];else S[kind][id]=v};
const save=(kind,id)=>{if(S.loaded)return store.put(kind,id,getData(kind,id))};
const allData=()=>({profile:S.profile,routine:S.routine,sessions:S.sessions,food:S.food,body:S.body});
async function reload(){const d=await store.load();S.profile=Object.assign(defaultProfile(),d.profile);S.routine=d.routine||defaultRoutine();Object.assign(S,{sessions:d.sessions,food:d.food,body:d.body,meta:d.meta,prev:d.prev,drafts:{}});if(S.loaded)render()}

/* ---------- avisos y deshacer ---------- */
function banner(msg,btn=''){$('#banner').innerHTML=msg?`<div class="banner"><span>${esc(msg)}</span>${btn}</div>`:''}
let toastT;
function toast(msg,label,fn,ms=8000){clearTimeout(toastT);const el=$('#toast');el.innerHTML=`<span role="status">${esc(msg)}</span>${label?`<button>${esc(label)}</button>`:''}`;el.hidden=false;
 if(label)$('button',el).onclick=()=>{el.hidden=true;fn()};if(ms)toastT=setTimeout(()=>{el.hidden=true},ms)}
/* Ejecuta un cambio que borra algo y ofrece deshacerlo. refs: [[tipo,id],…] */
function undoable(msg,refs,fn){const old=refs.map(([k,i])=>{const v=getData(k,i);return[k,i,v==null?null:clone(v)]});fn();render();
 toast(msg,'Deshacer',()=>{S.drafts={};old.forEach(([k,i,v])=>{setData(k,i,v);save(k,i)});render()})}

/* ---------- análisis ---------- */
const setTxt=x=>(num(x.kg)?fmt(num(x.kg),2):'pc')+'×'+(x.reps||'?')+(x.rpe?' @'+x.rpe:'');
function lastFor(name,date){const n=norm(name);let best=null;for(const k of Object.keys(S.sessions)){if(k>=date)continue;const en=(S.sessions[k].entries||[]).find(x=>norm(x.name)===n&&x.sets.some(isWork));if(en&&(!best||k>best.date))best={date:k,sets:en.sets.filter(isPerf)}}return best}
function history(name){const n=norm(name),out=[];Object.keys(S.sessions).sort().forEach(k=>{const en=(S.sessions[k].entries||[]).find(x=>norm(x.name)===n);if(!en)return;const sets=en.sets.filter(isWork);if(sets.length)out.push({date:k,sets,name:en.name,bw:en.bw})});return out}
/* En una sesión la meta es tr/trpe; en la rutina, reps/rpe. Lo registrado no cambia la meta. */
function targetTxt(sets){const g=[];sets.forEach(s=>{const x={t:s.t,reps:s.tr??s.reps,rpe:s.trpe??s.rpe},l=g[g.length-1];if(l&&l.t===x.t&&l.reps===x.reps&&l.rpe===x.rpe)l.n++;else g.push({...x,n:1})});return g.map(x=>(x.t==='N'?'':x.t+' ')+x.n+'×'+(x.reps||'?')+(x.rpe?' @'+x.rpe:'')).join(' · ')}

/* ---------- objetivo diario ---------- */
const dayOf=s=>dayIn(S.routine,s);
function goalCard(s){const g=s.goal;if(!g)return '';const met=goalMet(s),b=best(goalSets(s)),here=s.entries.some(e=>norm(e.name)===norm(g.name));
 const info=!goalMark(g)?'Define los kilos o las repeticiones en Rutina.':b?'Mejor serie: '+(b.kg>0?fmt(b.kg,2)+' kg × '+b.r:b.r+' rep.'):here?'Se marca solo cuando registres la serie.':'Este ejercicio no está en la sesión.';
 return `<div class="card ${met?'met':''}" id="goal"><div class="gh"><span>${s.date===todayKey()?'Objetivo de hoy':'Objetivo del día'}</span>${met?'<b>✓ Cumplido</b>':''}</div><div class="gt">${esc(g.name)}${goalMark(g)?` · <span style="white-space:nowrap">${esc(goalMark(g))}</span>`:''}</div><p>${esc(info)}</p></div>`}
function syncGoal(d){const s=S.sessions[todayKey()];if(s&&dayOf(s)===d){s.goal=goalSnap(d);save('sessions',s.date)}}

/* ---------- sugerencia de carga ---------- */
function sugFor(e,date){if(date<todayKey())return suggestAll({...e,sets:[]},[],date,0);const past=history(e.name).filter(h=>h.date<date).reverse().slice(0,2);return suggestAll(e,past,date,isBw(e)?bwAt(S.body,date)||0:0)}
const kgIn=kg=>kg>0?String(Math.round(kg*100)/100).replace('.',','):'';
/* Ajuste para la serie si según lo hecho hoy en el mismo ejercicio */
function adj(e,si,s){if(s.ended||s.date<todayKey())return null;const g=s.goal,mine=g&&norm(g.name)===norm(e.name),i=s.entries.indexOf(e),rest=s.entries.slice(i+1).filter(o=>o.sets.some(isTodo));
 return nextSet(e,si,{bw:isBw(e)?bwAt(S.body,s.date):0,goal:mine?g:null,met:mine&&goalMet(s),later:g&&!mine&&!goalMet(s)&&rest.some(o=>norm(o.name)===norm(g.name))?g.name:null,next:rest[0]&&rest[0].name})}
const loadTxt=(e,g)=>(g.kg>0?fmt(g.kg,2)+' kg':isBw(e)?'peso corporal':'la misma carga')+' × '+g.reps;
const nextTodo=(e,i)=>e.sets.findIndex((x,j)=>j>i&&x.t!=='C'&&isTodo(x));
const RPES=[6,7,8,9,10];
/* Aviso bajo la última serie hecha: pide el RPE con un toque y dice qué hacer en la siguiente. */
function adjBox(e,si,s){const j=nextTodo(e,si),a=j<0?null:adj(e,j,s),x=e.sets[si],ask=num(x.rpe)==null&&num(x.reps)>0&&s.date>=todayKey()&&!s.ended;
 if(ask)return `<div class="sug ask" data-si="${si}"><b>¿Qué RPE fue la serie ${si+1}?</b><span class="rpes">${RPES.map(r=>`<button data-act="rpe" data-v="${r}">${r}</button>`).join('')}</span>${a?`<span>${a.dir==='down'?esc(a.why)+' Baja a '+esc(loadTxt(e,a))+'.':'Con el RPE te digo si subir, mantener o bajar.'}</span>`:''}</div>`;
 return a?`<p class="sug ${a.dir}"><b>${SIGN[a.dir][0]} Serie ${j+1}: ${SIGN[a.dir][1].toLowerCase()} ${esc(loadTxt(e,a))}</b> ${esc(a.why)}</p>`:''}
const lastDone=e=>{const i=e.sets.findLastIndex(x=>isWork(x));return i>=0&&(e.sets[i].done||num(e.sets[i].rpe)!=null)?i:-1};
/* Repite el ajuste en la barra de descanso, que siempre está a la vista */
function restNext(e,s){const i=lastDone(e),j=i<0?-1:nextTodo(e,i),a=j<0?null:adj(e,j,s);$('#rNext').textContent=a&&!a.ask?`${SIGN[a.dir][0]} Serie ${j+1}: ${loadTxt(e,a)}`:''}
/* Lo que se muestra en gris y se autocompleta al marcar: el ajuste de hoy, la sugerencia de la semana o la última vez. */
function hint(e,si,date,sug=sugFor(e,date)){const x=e.sets[si],a=adj(e,si,getSess(date));if(a)return{kg:kgIn(a.kg),reps:a.fill};const g=sug.of(x);if(g)return{kg:kgIn(g.kg),reps:g.fill};const l=lastFor(e.name,date),p=prevSet(l&&l.sets,e.sets,si);return{kg:p?p.kg||'':'',reps:(p&&p.reps)||''}}
const SIGN={up:['↑','Sube a'],keep:['=','Mantén'],down:['↓','Baja a']},GROUP={T:'Top set',B:'Back-off',N:'Series'};
const sugTxt=(sug,e)=>sug.list.map(g=>`<p class="sug ${g.dir}"><b>${SIGN[g.dir][0]} ${sug.list.length>1?GROUP[g.t]+': '+SIGN[g.dir][1].toLowerCase():SIGN[g.dir][1]} ${g.kg>0?fmt(g.kg,2)+' kg':isBw(e)?'peso corporal':'la carga'} × ${esc(g.reps)}</b> ${esc(g.why)}</p>`).join('');

/* ---------- sesión de hoy ---------- */
function buildSession(date,day){return{date,dayId:day?day.id:null,name:day?day.name:'Sesión libre',goal:goalSnap(day),notes:'',entries:(day?day.exercises:[]).map(x=>({id:uid(),name:x.name,rest:x.rest,note:x.note||'',bw:isBw(x),...(num(x.step)>0?{step:num(x.step)}:{}),sets:x.sets.map(s=>({t:s.t,reps:'',kg:'',rpe:'',done:false,tr:s.reps,trpe:s.rpe}))}))}}
function getSess(date){const o=S.sessions[date];if(o){if(o.goal===undefined&&(date>=todayKey()||!work(o).length))o.goal=goalSnap(dayOf(o));return o}if(!S.drafts[date]){const d=planFor(S.routine,S.sessions,date).day;const s=buildSession(date,d);if(!d)s.unassigned=true;S.drafts[date]=s}return S.drafts[date]}
/* Al guardar se descartan los borradores: lo que toca otros días puede cambiar. */
function touch(s){const d=s.date;S.sessions[d]=s;S.drafts={};delete s.unassigned;save('sessions',d)}
const saveRoutine=()=>{S.drafts={};save('routine','x')};

function planTxt(s,p,cur){const late=p.late.filter(d=>d!==cur).map(d=>d.name).join(', ');
 return (s.unassigned?(p.complete?' · Semana completa.':' · No hay una sesión asignada a este día. Elige una abajo.'):p.moved&&p.day===cur&&!work(s).length?' · Toca '+cur.name+', que quedó pendiente.':'')+(late?' · Pendiente esta semana: '+late+'.':'')}
function viewHoy(){const date=S.date,s=getSess(date),done=work(s).length,total=planned(s),plan=planFor(S.routine,S.sessions,date);
 const cur=dayOf(s),chips=S.routine.days.map(d=>`<button class="chip ${cur===d?'on':''}" data-act="pickday" data-d="${d.id}">${esc(d.name)}${plan.done.has(d.id)?' ✓':''}</button>`).join('')+`<button class="chip ${!s.dayId&&!s.unassigned?'on':''}" data-act="pickday" data-d="">Libre</button>`;
 return `<div class="datenav"><button class="icon" data-act="datenav" data-n="-1" aria-label="Día anterior">‹</button><h1>${esc(longDate(date))}</h1><button class="icon" data-act="datenav" data-n="1" aria-label="Día siguiente">›</button></div>
 <p class="sub">${date===todayKey()?'Hoy':'<button class="btn ghost small" data-act="datetoday">Ir a hoy</button>'}${esc(planTxt(s,plan,cur))}</p>
 <div class="chips" aria-label="Sesión">${chips}</div>
 ${goalCard(s)}
 <div class="card"><div class="prog"><span>Series hechas <b id="pDone">${done}</b> de ${total}</span><span>Volumen <b id="pVol">${fmt(vol(s),0)}</b> kg</span></div><div class="bar"><i id="pBar" style="width:${total?Math.min(100,done/total*100):0}%"></i></div></div>
 ${s.ended?endedCard(s):(s.entries.map((e,i)=>entryCard(e,i,date)).join('')||'<p class="empty">Sesión libre sin ejercicios. Agrega el primero.</p>')+'<button class="btn ghost" style="width:100%;margin-bottom:12px" data-act="addex">+ Ejercicio</button>'}
 <div class="card"><label class="f" style="margin:0">Notas de la sesión<textarea id="sNotes" placeholder="Cómo te sentiste, sueño, molestias…">${esc(s.notes||'')}</textarea></label></div>
 ${s.ended||!s.entries.length?'':'<button class="btn" style="width:100%;margin-bottom:12px" data-act="finish">Terminar sesión</button>'}
 ${S.sessions[date]?'<button class="btn danger small" data-act="delsess">Borrar esta sesión</button>':''}`}
/* ---------- cierre de la sesión ---------- */
const missed=s=>s.entries.reduce((a,e)=>a+e.sets.filter(x=>x.t!=='C'&&!isPerf(x)).length,0);
/* Una línea por ejercicio: lo hecho y cuántas series quedaron sin hacer */
const recap=s=>s.entries.map(e=>{const w=e.sets.filter(isWork),m=e.sets.filter(x=>x.t!=='C'&&!isPerf(x)).length;return `<div class="recap"><b>${esc(e.name)}</b><span>${w.length?esc(w.map(setTxt).join(' · ')):'No lo hice'}${w.length&&m?` · <em>${m} sin hacer</em>`:''}</span></div>`}).join('');
const endedCard=s=>`<div class="card"><div class="row" style="justify-content:space-between"><h2 style="margin:0">Sesión terminada</h2><button class="btn ghost small" data-act="reopen">Reabrir</button></div>${recap(s)}</div>`;
function finishSheet(s){const n=work(s).length,m=missed(s),r=s.entries.flatMap(e=>e.sets.filter(isWork)).filter(x=>num(x.rpe)==null).length,un=(k,a,b)=>k===1?a:b;
 if(!n)return openSheet('<h2>Terminar sesión</h2><p class="sub">Todavía no registras ninguna serie. Marca al menos una con ✓ para poder terminar.</p><div class="actions"><button class="btn" data-act="closesheet">Volver</button></div>');
 openSheet(`<h2>Terminar sesión</h2><div class="tiles"><div class="tile"><b>${n}</b><span>de ${planned(s)} series</span></div><div class="tile"><b>${fmt(vol(s),0)}</b><span>kg de volumen</span></div><div class="tile"><b>${s.goal?(goalMet(s)?'Sí':'No'):'–'}</b><span>Objetivo</span></div></div>${recap(s)}
 ${m?`<p class="sub" style="margin-top:12px">${m} ${un(m,'serie queda','series quedan')} como no ${un(m,'hecha','hechas')}. No ${un(m,'suma','suman')} en tu progreso.</p>`:''}${r?`<p class="sub" style="margin-top:12px">${r} ${un(r,'serie está','series están')} sin RPE. Si lo anotas, la próxima sugerencia será más precisa.</p>`:''}
 <div class="actions"><button class="btn ghost" data-act="closesheet">Volver</button><button class="btn" id="endOk">Terminar</button></div>`);
 $('#endOk').onclick=()=>{s.ended=true;touch(s);stopRest();closeSheet();render();scrollTo(0,0)}}
function setSheet(e,si,s){const x=e.sets[si],names={N:'Normal',T:'Top set',B:'Back-off',C:'Calentamiento'},has=isPerf(x)||x.kg||x.rpe;
 openSheet(`<h2>${esc(e.name)} · serie ${si+1}</h2><p class="lbl">Tipo</p><div class="chips wrap">${TAGS.map(t=>`<button class="chip ${x.t===t?'on':''}" data-t="${t}">${names[t]}</button>`).join('')}</div><div class="stack">${x.skip?'<button class="btn" id="sBack">Sí la voy a hacer</button>':`<button class="btn" id="sSkip">No la hice</button>`}${has?'<button class="btn ghost" id="sClear">Borrar lo anotado</button>':''}<button class="btn ghost" data-act="closesheet">Cerrar</button></div>`);
 const run=fn=>{closeSheet();fn();touch(s);restNext(e,s);render()},wipe=()=>{Object.assign(x,{kg:'',reps:'',rpe:'',done:false});delete x.auto;delete x.skip},safe=(msg,fn)=>{closeSheet();if(has)undoable(msg,[['sessions',s.date]],()=>{fn();touch(s)});else{fn();touch(s);render()}restNext(e,s)};
 $$('#sheetBody .chip').forEach(b=>b.onclick=()=>run(()=>{x.t=b.dataset.t}));
 if($('#sBack'))$('#sBack').onclick=()=>run(()=>{delete x.skip});if($('#sSkip'))$('#sSkip').onclick=()=>safe('Serie sin hacer',()=>{wipe();x.skip=true});if($('#sClear'))$('#sClear').onclick=()=>safe('Serie borrada',wipe)}
function entryCard(e,ei,date){const last=lastFor(e.name,date),sug=sugFor(e,date);
 const cur=getSess(date),ld=lastDone(e),box=ld>=0?adjBox(e,ld,cur):'';
 const rows=e.sets.map((x,si)=>{const ph=hint(e,si,date,sug);return x.skip?`<div class="srow skip" data-si="${si}"><button class="tag ${x.t}" data-act="tag" aria-label="Opciones de la serie ${si+1}">${x.t==='N'?si+1:x.t}</button><span>No la hice</span><button class="btn ghost small" data-act="unskip">Hacerla</button></div>${si===ld?box:''}`:`<div class="srow ${x.done?'done':''}" data-si="${si}"><button class="tag ${x.t}" data-act="tag" aria-label="Opciones de la serie ${si+1}">${x.t==='N'?si+1:x.t}</button>
  <input data-f="kg" inputmode="decimal" placeholder="${esc(ph.kg)}" value="${esc(x.kg)}" aria-label="Kilos serie ${si+1}"><input data-f="reps" inputmode="numeric" placeholder="${esc(ph.reps||x.tr||'')}" value="${esc(x.reps)}" aria-label="Repeticiones serie ${si+1}"><input data-f="rpe" inputmode="decimal" placeholder="${esc(x.trpe||'')}" value="${esc(x.rpe)}" aria-label="RPE serie ${si+1}">
  <button class="chk" data-act="done" aria-pressed="${!!x.done}" aria-label="Serie hecha">✓</button></div>${si===ld?box:''}`}).join('');
 return `<section class="card ex" data-ei="${ei}"><header><h3>${esc(e.name)}</h3><button class="icon" data-act="exmenu" aria-label="Opciones del ejercicio">⋯</button></header>
 <p class="meta">Meta: ${esc(targetTxt(e.sets)||'libre')}</p>${last?`<p class="last"><b>Última vez · ${shortDate(last.date)}:</b> ${(w=>esc(w.slice(0,4).map(setTxt).join(' · '))+(w.length>4?' …':''))(last.sets.filter(isWork))}</p>`:''}${ld<0?sugTxt(sug,e):''}${e.note?`<p class="note">${esc(e.note)}</p>`:''}
 <div class="srow head"><span></span><span>${isBw(e)?'+ kg':'kg'}</span><span>reps</span><span>RPE</span><span></span></div>${rows}
 <div class="exfoot"><button class="btn ghost small" data-act="addset">+ Serie</button><button class="btn ghost small" data-act="rmset">− Serie</button></div></section>`}

/* ---------- temporizador ---------- */
const T={end:0,iv:null,hide:null};
function startRest(sec,label){T.fired=0;T.end=Date.now()+sec*1000;$('#rLabel').textContent='Descanso · '+label;$('#rest').hidden=false;$('#rest').classList.remove('go');clearInterval(T.iv);clearTimeout(T.hide);T.iv=setInterval(tick,250);tick()}
function tick(){const left=Math.ceil((T.end-Date.now())/1000),el=$('#rest');if(left>0){$('#rTime').textContent=Math.floor(left/60)+':'+pad(left%60)}else{$('#rTime').textContent='¡Siguiente serie!';el.classList.add('go');if(!T.fired){T.fired=1;try{navigator.vibrate&&navigator.vibrate([200,100,200])}catch(e){}}clearInterval(T.iv);T.hide=setTimeout(()=>{el.hidden=true},20000)}}
function stopRest(){clearInterval(T.iv);clearTimeout(T.hide);T.fired=0;$('#rest').hidden=true}

/* ---------- rutina ---------- */
function viewRutina(){const days=S.routine.days;
 return `<h1>Rutina</h1><p class="sub">Los cambios valen para las próximas sesiones. Lo que ya registraste no cambia.</p>${days.map(dayCard).join('')}
 <div class="row"><button class="btn" data-act="addday">+ Nueva sesión</button><button class="btn ghost" data-act="resetroutine">Restablecer plantilla</button></div>`}
const goalLabel=d=>{const g=goalSnap(d);return g?'Objetivo: '+goalTxt(g):'Sin objetivo'};
function goalEditor(d){const g=goalSnap(d)?d.goal:null;return `<p class="lbl">Objetivo del día</p><label class="f">Ejercicio<select data-r="gex" data-d="${d.id}"><option value="">Sin objetivo</option>${d.exercises.map(x=>`<option value="${x.id}" ${g&&g.ex===x.id?'selected':''}>${esc(x.name)}</option>`).join('')}</select></label>
 ${g?`<div class="g2"><label class="f">Kilos<input data-r="gkg" data-d="${d.id}" inputmode="decimal" placeholder="opcional" value="${esc(g.kg)}"></label><label class="f">Repeticiones<input data-r="greps" data-d="${d.id}" inputmode="numeric" value="${esc(g.reps)}"></label></div>`:''}<p class="lbl">Ejercicios</p>`}
function dayCard(d){const open=S.openDay===d.id;
 return `<section class="card"><button class="dayhead" data-act="toggleday" data-d="${d.id}" aria-expanded="${open}"><span><h3 data-dlabel="${d.id}">${esc(d.name)}</h3><small>${d.wd==null?'Sin día fijo':DAYS[d.wd]} · ${d.exercises.length} ejercicios</small><small data-glabel="${d.id}">${esc(goalLabel(d))}</small></span><span class="icon">${open?'−':'+'}</span></button>
 ${open?`<div class="g2"><label class="f">Nombre<input data-r="dname" data-d="${d.id}" value="${esc(d.name)}"></label><label class="f">Día de la semana<select data-r="wd" data-d="${d.id}"><option value="">Sin día fijo</option>${DAYS.map((n,i)=>`<option value="${i}" ${d.wd===i?'selected':''}>${n}</option>`).join('')}</select></label></div>
 ${goalEditor(d)}<div>${d.exercises.map(x=>exEditor(d,x)).join('')||'<p class="empty">Sin ejercicios.</p>'}</div>
 <div class="row" style="margin-top:10px"><button class="btn small" data-act="addrex" data-d="${d.id}">+ Ejercicio</button><button class="btn danger small" data-act="delday" data-d="${d.id}">Eliminar sesión</button></div>`:''}</section>`}
function exEditor(d,x){const open=S.openEx===x.id,a=`data-d="${d.id}" data-e="${x.id}"`;
 return `<div class="exrow"><button class="sum" data-act="toggleex" data-e="${x.id}" aria-expanded="${open}"><span><b>${esc(x.name)}</b><br><span class="tg">${esc(targetTxt(x.sets))}</span></span><span class="icon">${open?'−':'›'}</span></button>
 ${open?`<label class="f">Nombre del ejercicio<input data-r="name" ${a} value="${esc(x.name)}" list="exnames"></label>
 <div class="g2"><label class="f">Descanso (segundos)<input data-r="rest" ${a} inputmode="numeric" value="${esc(x.rest)}"></label><label class="f">Salto de carga (kg)<input data-r="step" ${a} inputmode="decimal" placeholder="${kgIn(stepOf({name:x.name}))}" value="${kgIn(num(x.step))}"></label></div><label class="f">Nota<input data-r="note" ${a} value="${esc(x.note)}"></label>
 <label class="chk2"><input type="checkbox" data-r="bw" ${a} ${isBw(x)?'checked':''}>Los kilos son lastre sobre mi peso corporal</label>
 <p class="lbl">Series meta</p>${x.sets.map((s,i)=>`<div class="setedit"><select data-r="t" ${a} data-s="${i}" aria-label="Tipo"><option value="N" ${s.t==='N'?'selected':''}>Normal</option><option value="T" ${s.t==='T'?'selected':''}>Top set</option><option value="B" ${s.t==='B'?'selected':''}>Back-off</option><option value="C" ${s.t==='C'?'selected':''}>Calent.</option></select><input data-r="reps" ${a} data-s="${i}" value="${esc(s.reps)}" placeholder="reps" aria-label="Repeticiones meta"><input data-r="rpe" ${a} data-s="${i}" value="${esc(s.rpe)}" placeholder="RPE" aria-label="RPE meta"><button class="icon" data-act="rmrset" ${a} data-s="${i}" aria-label="Quitar serie">✕</button></div>`).join('')}
 <div class="row" style="margin-top:10px"><button class="btn ghost small" data-act="addrset" ${a}>+ Serie</button><button class="btn ghost small" data-act="mvex" ${a} data-n="-1">↑</button><button class="btn ghost small" data-act="mvex" ${a} data-n="1">↓</button><button class="btn danger small" data-act="delrex" ${a}>Quitar</button></div>`:''}</div>`}
const exNames=()=>{const m=new Map();S.routine.days.forEach(d=>d.exercises.forEach(x=>m.set(norm(x.name),x.name)));Object.values(S.sessions).forEach(s=>(s.entries||[]).forEach(e=>m.set(norm(e.name),e.name)));return[...m.values()]};

/* ---------- progreso ---------- */
function chart(pts){if(!pts.length)return '<p class="empty">Aún no hay registros de este ejercicio. Anota series en Hoy y aquí aparece la línea.</p>';
 const W=320,H=150,L=36,R=12,Tp=16,B=24,ys=pts.map(p=>p.y),mn=Math.min(...ys),mx=Math.max(...ys),sp=mx-mn||Math.max(1,mx*.1),lo=mn-sp*.2,hi=mx+sp*.2;
 const X=i=>pts.length===1?(L+(W-L-R)/2):L+(W-L-R)*i/(pts.length-1),Y=v=>Tp+(H-Tp-B)*(1-(v-lo)/(hi-lo)),dec=hi-lo<6?1:0;
 const grid=[0,1,2].map(k=>{const v=lo+(hi-lo)*k/2;return `<line class="gl" x1="${L}" x2="${W-R}" y1="${Y(v)}" y2="${Y(v)}"/><text class="tx" x="${L-6}" y="${Y(v)+4}" text-anchor="end">${fmt(v,dec)}</text>`}).join('');
 const lp=pts.length;return `<svg class="ch" viewBox="0 0 ${W} ${H}" role="img" aria-label="Evolución">${grid}<polyline class="ln" points="${pts.map((p,i)=>X(i)+','+Y(p.y)).join(' ')}"/>${pts.map((p,i)=>`<circle class="dt" cx="${X(i)}" cy="${Y(p.y)}" r="${i===lp-1?5:3}"/>`).join('')}
 <text class="tv" x="${X(lp-1)}" y="${Y(pts[lp-1].y)-10}" text-anchor="${lp>1?'end':'middle'}">${fmt(pts[lp-1].y,dec)}</text><text class="tx" x="${L}" y="${H-6}">${shortDate(pts[0].d)}</text><text class="tx" x="${W-R}" y="${H-6}" text-anchor="end">${shortDate(pts[lp-1].d)}</text></svg>`}
const base=(e,date)=>isBw(e)?bwAt(S.body,date)||0:0;
function refBest(r){let b=null;Object.values(S.sessions).forEach(s=>s.entries.forEach(e=>{if(!refMatch(r,e.name))return;const x=best(e.sets.filter(isWork),base(e,s.date));if(x&&(!b||x.v>b.v))b=x}));return b}
const refTxt=r=>{const x=S.profile.refs[r.k];return x?(r.bw?'+':'')+fmt(x.kg,2)+' kg'+(x.reps?' × '+x.reps:''):'–'};
function viewProgreso(){const t0=todayKey(),from=addDays(t0,-6),wk=Object.values(S.sessions).filter(s=>s.date>=from&&s.date<=t0&&work(s).length);
 const pd=Object.values(S.food).filter(f=>f.date>=from&&f.date<=t0&&f.items.length).map(f=>foodTotals(f.items).p);
 const names=exNames(),sel=S.progEx||names.find(n=>norm(n).includes('chin'))||names[0],h=history(sel),load=h.some(x=>x.sets.some(s=>(num(s.kg)||0)>0)),lastre=h.length&&isBw(h[h.length-1]),noBw=lastre&&load&&bwAt(S.body,t0)==null;
 const pts=h.map(x=>{const b=best(x.sets,base(x,x.date));return b?{d:x.date,y:load?(noBw?b.kg:b.rm??0):b.r}:null}).filter(Boolean),bw=Object.values(S.body).sort((a,b)=>a.date<b.date?-1:1);
 const hist=Object.values(S.sessions).filter(s=>work(s).length).sort((a,b)=>a.date<b.date?1:-1).slice(0,12);
 return `<h1>Progreso</h1><div class="tiles"><div class="tile"><b>${wk.length}</b><span>Sesiones, 7 días</span></div><div class="tile"><b>${wk.reduce((a,s)=>a+work(s).length,0)}</b><span>Series, 7 días</span></div><div class="tile"><b>${pd.length?fmt(pd.reduce((a,b)=>a+b,0)/pd.length,0):'–'}</b><span>Proteína g/día</span></div></div>
 <div class="card"><div class="row" style="justify-content:space-between"><h2>Marcas de referencia</h2><button class="btn ghost small" data-act="refs">Editar</button></div><table class="t"><tr><th>Ejercicio</th><th>Antes del parón</th><th>Ahora</th></tr>${REFS.map(r=>{const b=refBest(r);return `<tr><td>${r.l}</td><td class="n">${refTxt(r)}</td><td class="n">${b?(b.kg>0?(r.bw?'+':'')+fmt(b.kg,2)+' kg × '+b.r:'pc × '+b.r):'–'}</td></tr>`}).join('')}</table></div>
 <div class="card"><h2>Por ejercicio</h2><select id="progEx" aria-label="Ejercicio">${names.map(n=>`<option ${n===sel?'selected':''}>${esc(n)}</option>`).join('')}</select>
 <p class="lbl">${!load?'Mejor serie, repeticiones':noBw?'Lastre de la mejor serie (kg)':lastre?'1RM estimado, lastre (kg)':'Mejor serie, 1RM estimado (kg)'}</p>${noBw?'<p class="empty">Anota tu peso corporal más abajo para estimar el 1RM con lastre.</p>':''}${chart(pts)}
 ${h.slice(-5).reverse().map(x=>`<p class="empty"><b>${shortDate(x.date)}</b> · ${esc(x.sets.map(setTxt).join(' · '))}</p>`).join('')}</div>
 <div class="card"><h2>Peso corporal</h2><div class="row"><input id="bwIn" inputmode="decimal" placeholder="kg" aria-label="Peso corporal en kilos" style="flex:1;width:0"><input id="bwDate" type="date" value="${t0}" max="${t0}" aria-label="Fecha" style="flex:1.4;width:0"><button class="btn" data-act="savebw">Guardar</button></div>${chart(bw.slice(-20).map(b=>({d:b.date,y:b.kg})))}
 ${bw.slice(-4).reverse().map(b=>`<p class="empty"><b>${shortDate(b.date)}</b> · ${fmt(b.kg)} kg <button class="icon" style="font-size:14px;min-height:0;padding:0 6px" data-act="delbw" data-d="${b.date}" aria-label="Borrar">✕</button></p>`).join('')}</div>
 <div class="card"><h2>Historial</h2>${hist.map(s=>`<button class="hist" data-act="gosess" data-d="${s.date}"><span><b>${esc(s.name)}</b><br><small>${esc(longDate(s.date))}</small>${goalMet(s)?'<br><small class="ok">✓ Objetivo cumplido</small>':''}</span><span><b>${work(s).length}</b> series<br><small>${fmt(vol(s),0)} kg</small></span></button>`).join('')||'<p class="empty">Todavía no hay sesiones registradas.</p>'}</div>`}

/* ---------- comida ---------- */
const foodTotals=it=>it.reduce((a,x)=>({kcal:a.kcal+(x.kcal||0),p:a.p+(x.p||0),c:a.c+(x.c||0),f:a.f+(x.f||0)}),{kcal:0,p:0,c:0,f:0});
function frequent(){const m=new Map();Object.values(S.food).sort((a,b)=>a.date<b.date?-1:1).forEach(d=>d.items.forEach(x=>{const k=norm(x.name),o=m.get(k);m.set(k,{...x,n:(o?o.n:0)+1})}));return[...m.values()].sort((a,b)=>b.n-a.n).slice(0,8)}
function viewComida(){const k=S.foodDate,day=S.food[k]||{date:k,items:[]},T=foodTotals(day.items),kt=S.profile.kcal,pt=S.profile.protein||0;
 return `<div class="datenav"><button class="icon" data-act="fdate" data-n="-1" aria-label="Día anterior">‹</button><h1>${esc(longDate(k))}</h1><button class="icon" data-act="fdate" data-n="1" aria-label="Día siguiente">›</button></div>
 <p class="sub">${k===todayKey()?'Hoy':'<button class="btn ghost small" data-act="ftoday">Ir a hoy</button>'}</p>
 <div class="card"><div class="row" style="justify-content:space-between;align-items:flex-end"><div><div class="big">${fmt(T.kcal,0)} <small>${kt?'/ '+fmt(kt,0)+' kcal':'kcal'}</small></div></div><button class="btn ghost small" data-act="targets">Metas</button></div>
 <div class="bar" style="margin:8px 0 14px"><i style="width:${kt?Math.min(100,T.kcal/kt*100):0}%"></i></div>
 <div class="big">${fmt(T.p,0)} <small>/ ${fmt(pt,0)} g de proteína</small></div><div class="bar good" style="margin:8px 0 8px"><i style="width:${pt?Math.min(100,T.p/pt*100):0}%"></i></div>
 <p class="empty" style="margin:0">Carbohidratos ${fmt(T.c,0)} g · Grasas ${fmt(T.f,0)} g${kt?'':' · Define tu meta de calorías en Metas'}</p></div>
 ${MEALS.map(m=>{const its=day.items.filter(x=>x.meal===m),mt=foodTotals(its);return `<section class="card meal"><header><h3>${m}</h3><span class="tg" style="color:var(--muted);font-size:13px">${its.length?fmt(mt.kcal,0)+' kcal · '+fmt(mt.p,0)+' g P':''}</span></header>${its.map(x=>`<button class="item" data-act="editfood" data-id="${x.id}"><span>${esc(x.name)}<small>P ${fmt(x.p,0)} · C ${fmt(x.c,0)} · G ${fmt(x.f,0)}</small></span><span class="k">${fmt(x.kcal,0)}</span></button>`).join('')}<button class="btn ghost small" style="margin-top:8px" data-act="addfood" data-m="${m}">+ Agregar</button></section>`}).join('')}`}
function foodSheet(meal,item){const fr=frequent(),chip=(n,a,b,c,d)=>`<button class="chip" data-act="fillfood" data-n="${esc(n)}" data-v="${a},${b},${c},${d}">${esc(n)}</button>`,v=x=>x==null?'':esc(String(x).replace('.',','));
 openSheet(`<h2>${item?'Editar alimento':'Agregar · '+esc(meal)}</h2><label class="f">Alimento<input id="fName" value="${esc(item?item.name:'')}" autocomplete="off"></label>
 <div class="g4">${[['fK','kcal',item&&item.kcal],['fP','Prot. g',item&&item.p],['fC','Carb. g',item&&item.c],['fF','Grasa g',item&&item.f]].map(([i,l,x])=>`<label class="f">${l}<input id="${i}" inputmode="decimal" value="${v(x)}"></label>`).join('')}</div>
 ${fr.length?`<p class="lbl">Frecuentes</p><div class="chips wrap">${fr.map(x=>chip(x.name,x.kcal??'',x.p??'',x.c??'',x.f??'')).join('')}</div>`:''}
 <details><summary>Referencias aproximadas</summary><div class="chips wrap">${FOODS.map(x=>chip(...x)).join('')}</div></details>
 <div class="actions"><button class="btn" id="fSave">${item?'Guardar':'Agregar'}</button>${item?'<button class="btn danger" id="fDel">Eliminar</button>':'<button class="btn ghost" id="fMore">Agregar y otro</button>'}</div>`);
 const read=()=>({name:$('#fName').value.trim(),kcal:num($('#fK').value),p:num($('#fP').value),c:num($('#fC').value),f:num($('#fF').value)});
 const day=()=>S.food[S.foodDate]||(S.food[S.foodDate]={date:S.foodDate,items:[]});
 const add=more=>{const r=read();if(!r.name&&r.kcal==null)return $('#fName').focus();if(!r.name)r.name='Sin nombre';if(item)Object.assign(item,r);else day().items.push({id:uid(),meal,...r});save('food',S.foodDate);render();
  if(more){['fName','fK','fP','fC','fF'].forEach(i=>$('#'+i).value='');$('#fName').focus()}else closeSheet()};
 $('#fSave').onclick=()=>add(false);if($('#fMore'))$('#fMore').onclick=()=>add(true);
 if($('#fDel'))$('#fDel').onclick=()=>{const k=S.foodDate;closeSheet();undoable('Alimento eliminado',[['food',k]],()=>{const d=day();d.items=d.items.filter(x=>x!==item);save('food',k)})}}

/* ---------- ventana inferior ---------- */
function openSheet(html){$('#sheetBody').innerHTML=html;$('#sheet').hidden=false}
function closeSheet(){$('#sheet').hidden=true;$('#sheetBody').innerHTML=''}
function confirmSheet(title,msg,yes,fn){openSheet(`<h2>${esc(title)}</h2><p class="sub">${esc(msg)}</p><div class="actions"><button class="btn ghost" data-act="closesheet">Cancelar</button><button class="btn" id="cYes">${esc(yes)}</button></div>`);$('#cYes').onclick=()=>{closeSheet();fn()}}
function nameSheet(title,val,btn,fn){openSheet(`<h2>${esc(title)}</h2><label class="f">Ejercicio<input id="nIn" list="exnames" value="${esc(val)}" autocomplete="off"></label><datalist id="exnames">${exNames().map(n=>`<option value="${esc(n)}">`).join('')}</datalist><div class="actions"><button class="btn" id="nOk">${esc(btn)}</button></div>`);
 const go=()=>{const v=$('#nIn').value.trim();if(!v)return $('#nIn').focus();closeSheet();fn(v)};$('#nOk').onclick=go;$('#nIn').addEventListener('keydown',e=>{if(e.key==='Enter')go()})}

/* ---------- acciones ---------- */
const idx=el=>({ei:+el.closest('.ex').dataset.ei,si:el.closest('.srow')?+el.closest('.srow').dataset.si:0});
const rDay=id=>S.routine.days.find(d=>d.id===id),rEx=(d,e)=>d.exercises.find(x=>x.id===e);
const A={
 tab(el){S.tab=el.dataset.t;render();scrollTo(0,0)},
 datenav(el){S.date=addDays(S.date,+el.dataset.n);render()},datetoday(){S.date=todayKey();render()},
 fdate(el){S.foodDate=addDays(S.foodDate,+el.dataset.n);render()},ftoday(){S.foodDate=todayKey();render()},
 closesheet(){closeSheet()},rest30(){clearTimeout(T.hide);T.end=Math.max(T.end,Date.now())+30000;$('#rest').classList.remove('go');T.fired=0;clearInterval(T.iv);T.iv=setInterval(tick,250);tick()},restoff(){stopRest()},
 pickday(el){const s=getSess(S.date),id=el.dataset.d||null;if(id===(dayOf(s)?.id??null)&&!s.unassigned)return;
  const go=()=>{const ns=buildSession(S.date,rDay(id));ns.notes=s.notes||'';if(S.sessions[S.date]){S.sessions[S.date]=ns;S.drafts={};save('sessions',S.date)}else{S.drafts[S.date]=ns;render()}};
  S.sessions[S.date]?undoable('Sesión cambiada',[['sessions',S.date]],go):go()},
 tag(el){const{ei,si}=idx(el),s=getSess(S.date);setSheet(s.entries[ei],si,s)},
 unskip(el){const{ei,si}=idx(el),s=getSess(S.date);delete s.entries[ei].sets[si].skip;touch(s);render()},
 finish(){finishSheet(getSess(S.date))},reopen(){const s=getSess(S.date);delete s.ended;touch(s);render()},
 done(el){const{ei,si}=idx(el),s=getSess(S.date),e=s.entries[ei],x=e.sets[si];x.done=!x.done;
  if(x.done){const ph=hint(e,si,S.date);const kg=x.kg?'':ph.kg,reps=x.reps?'':ph.reps||(/^\d+$/.test(x.tr)?x.tr:'');if(kg)x.kg=kg;if(reps)x.reps=reps;if(kg||reps)x.auto={kg,reps};startRest(e.rest||90,e.name)}else{/* al desmarcar se va lo que puso la app, no lo que escribió la persona */const a=x.auto||{};if(a.kg&&x.kg===a.kg)x.kg='';if(a.reps&&x.reps===a.reps)x.reps='';if(!x.reps)x.rpe='';delete x.auto;stopRest()}touch(s);restNext(e,s);render()},
 rpe(el){const s=getSess(S.date),e=s.entries[+el.closest('.ex').dataset.ei];e.sets[+el.closest('.ask').dataset.si].rpe=el.dataset.v;touch(s);restNext(e,s);render()},
 addset(el){const{ei}=idx(el),s=getSess(S.date),e=s.entries[ei],l=e.sets[e.sets.length-1];e.sets.push({t:'N',reps:'',kg:'',rpe:'',done:false,tr:l?l.tr:'',trpe:l?l.trpe:''});touch(s);render()},
 rmset(el){const{ei}=idx(el),s=getSess(S.date),e=s.entries[ei];if(e.sets.length<2)return;const x=e.sets[e.sets.length-1],go=()=>{e.sets.pop();touch(s)};if(x.done||x.kg||x.reps||x.rpe)undoable('Serie borrada',[['sessions',s.date]],go);else{go();render()}},
 exmenu(el){const{ei}=idx(el),s=getSess(S.date);openSheet(`<h2>${esc(s.entries[ei].name)}</h2><div class="menu"><button data-m="rep">Reemplazar ejercicio</button><button data-m="up">Mover arriba</button><button data-m="down">Mover abajo</button>${s.entries[ei].sets.some(isTodo)?`<button data-m="skip">${s.entries[ei].sets.some(isPerf)?'No haré las series que faltan':'No haré este ejercicio hoy'}</button>`:''}<button class="dng" data-m="del">Quitar de esta sesión</button></div>`);
  $$('#sheetBody .menu button').forEach(b=>b.onclick=()=>{const m=b.dataset.m;closeSheet();
   if(m==='rep')nameSheet('Reemplazar ejercicio',s.entries[ei].name,'Reemplazar',v=>{s.entries[ei].name=v;delete s.entries[ei].bw;delete s.entries[ei].step;touch(s);render()});
   else if(m==='skip'){touch(s);undoable('Series sin hacer',[['sessions',s.date]],()=>{s.entries[ei].sets.filter(isTodo).forEach(x=>{x.skip=true;x.kg=x.rpe='';delete x.auto});touch(s)})}
   else if(m==='del'){touch(s);undoable('Ejercicio quitado',[['sessions',s.date]],()=>{s.entries.splice(ei,1);touch(s)})}
   else{const j=ei+(m==='up'?-1:1);if(j>=0&&j<s.entries.length){[s.entries[ei],s.entries[j]]=[s.entries[j],s.entries[ei]];touch(s);render()}}})},
 addex(){const s=getSess(S.date);nameSheet('Agregar ejercicio','','Agregar',v=>{s.entries.push({id:uid(),name:v,rest:90,note:'',sets:rep(3,'N','','').map(x=>({t:'N',reps:'',kg:'',rpe:'',done:false,tr:'',trpe:''}))});touch(s);render()})},
 delsess(){const k=S.date;undoable('Sesión borrada',[['sessions',k]],()=>{delete S.sessions[k];S.drafts={};save('sessions',k)})},
 gosess(el){S.date=el.dataset.d;S.tab='hoy';render();scrollTo(0,0)},
 savebw(){const v=num($('#bwIn').value),k=$('#bwDate').value||todayKey();if(!(v>0))return $('#bwIn').focus();S.body[k]={date:k,kg:v};save('body',k);render()},delbw(el){const k=el.dataset.d;undoable('Peso borrado',[['body',k]],()=>{delete S.body[k];save('body',k)})},
 toggleday(el){S.openDay=S.openDay===el.dataset.d?null:el.dataset.d;render()},toggleex(el){S.openEx=S.openEx===el.dataset.e?null:el.dataset.e;render()},
 addday(){const d={id:uid(),wd:null,name:'Nueva sesión',goal:null,exercises:[]};S.routine.days.push(d);S.openDay=d.id;saveRoutine();render()},
 delday(el){undoable('Sesión eliminada de la rutina',[['routine','x']],()=>{S.routine.days=S.routine.days.filter(d=>d.id!==el.dataset.d);S.openDay=null;saveRoutine()})},
 addrex(el){const d=rDay(el.dataset.d),x=X('Nuevo ejercicio',rep(3,'N','8-10','8'),90);d.exercises.push(x);S.openEx=x.id;saveRoutine();render()},
 delrex(el){undoable('Ejercicio quitado',[['routine','x']],()=>{const d=rDay(el.dataset.d);d.exercises=d.exercises.filter(x=>x.id!==el.dataset.e);if(d.goal&&d.goal.ex===el.dataset.e)d.goal=null;saveRoutine()})},
 mvex(el){const d=rDay(el.dataset.d),i=d.exercises.findIndex(x=>x.id===el.dataset.e),j=i+(+el.dataset.n);if(j>=0&&j<d.exercises.length){[d.exercises[i],d.exercises[j]]=[d.exercises[j],d.exercises[i]];saveRoutine();render()}},
 addrset(el){const x=rEx(rDay(el.dataset.d),el.dataset.e),l=x.sets[x.sets.length-1]||{reps:'',rpe:''};x.sets.push({t:'N',reps:l.reps,rpe:l.rpe});saveRoutine();render()},
 rmrset(el){const x=rEx(rDay(el.dataset.d),el.dataset.e);x.sets.splice(+el.dataset.s,1);saveRoutine();render()},
 resetroutine(){confirmSheet('¿Restablecer la plantilla?','Vuelves a la rutina inicial de 5 sesiones y se conservan los objetivos de las que coinciden. Tu historial no se toca.','Restablecer',()=>undoable('Plantilla restablecida',[['routine','x']],()=>{S.routine=carryGoals(S.routine,defaultRoutine());S.openDay=S.openEx=null;saveRoutine()}))},
 refs(){openSheet(`<h2>Marcas de referencia</h2><p class="sub">Tus mejores marcas de antes. En los lastrados anota solo el lastre.</p>${REFS.map(r=>{const x=S.profile.refs[r.k]||{};return `<div class="refedit"><span>${r.l}</span><input inputmode="decimal" id="rk-${r.k}" placeholder="kg" aria-label="${r.l}, kilos" value="${esc(String(x.kg??'').replace('.',','))}"><input inputmode="numeric" id="rr-${r.k}" placeholder="reps" aria-label="${r.l}, repeticiones" value="${esc(x.reps??'')}"></div>`}).join('')}<div class="actions"><button class="btn" id="rOk">Guardar</button></div>`);
  $('#rOk').onclick=()=>{const o={};REFS.forEach(r=>{const kg=num($('#rk-'+r.k).value);if(kg>0)o[r.k]={kg,reps:num($('#rr-'+r.k).value)}});S.profile.refs=o;save('profile','x');closeSheet();render()}},
 data(){dataSheet()},
 addfood(el){foodSheet(el.dataset.m,null)},
 editfood(el){const it=(S.food[S.foodDate]||{items:[]}).items.find(x=>x.id===el.dataset.id);if(it)foodSheet(it.meal,it)},
 fillfood(el){const[k,p,c,f]=el.dataset.v.split(',');$('#fName').value=el.dataset.n;$('#fK').value=String(k).replace('.',',');$('#fP').value=String(p).replace('.',',');$('#fC').value=String(c).replace('.',',');$('#fF').value=String(f).replace('.',',')},
 targets(){openSheet(`<h2>Metas diarias</h2><div class="g2"><label class="f">Calorías (kcal)<input id="tK" inputmode="numeric" value="${esc(S.profile.kcal??'')}"></label><label class="f">Proteína (g)<input id="tP" inputmode="numeric" value="${esc(S.profile.protein??'')}"></label></div><p class="sub" style="margin-top:10px">Para definición suele funcionar proteína de 1,8 a 2,2 g por kg de peso. Las calorías las fijas tú.</p><div class="actions"><button class="btn" id="tOk">Guardar</button></div>`);
  $('#tOk').onclick=()=>{S.profile.kcal=num($('#tK').value);S.profile.protein=num($('#tP').value);save('profile','x');closeSheet();render()}}};
document.addEventListener('click',e=>{const el=e.target.closest('[data-act]');if(el&&A[el.dataset.act])A[el.dataset.act](el,e)});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('#sheet').hidden)closeSheet()});
const view=$('#view');
view.addEventListener('input',e=>{const t=e.target;
 if(t.id==='sNotes'){const s=getSess(S.date);s.notes=t.value;touch(s);return}
 const row=t.closest&&t.closest('.srow');if(row&&t.dataset.f){const s=getSess(S.date),x=s.entries[+row.closest('.ex').dataset.ei].sets[+row.dataset.si];x[t.dataset.f]=t.value;touch(s);
  const n=work(s).length;$('#pDone').textContent=n;$('#pBar').style.width=Math.min(100,n/(planned(s)||1)*100)+'%';$('#pVol').textContent=fmt(vol(s),0);const g=$('#goal');if(g)g.outerHTML=goalCard(s);return}
 if(t.dataset.r)routineEdit(t)});
/* Al terminar de escribir se recalcula el ajuste sin mover el foco ni perder el toque siguiente. */
function refreshCard(ei){const s=getSess(S.date),old=$(`.ex[data-ei="${ei}"]`);if(!old||!s.entries[ei])return;const f=document.activeElement,r=old.contains(f)&&f.dataset.f?[f.closest('.srow').dataset.si,f.dataset.f]:null;old.outerHTML=entryCard(s.entries[ei],ei,S.date);if(r)$(`.ex[data-ei="${ei}"] .srow[data-si="${r[0]}"] [data-f="${r[1]}"]`)?.focus({preventScroll:true});restNext(s.entries[ei],s)}
view.addEventListener('change',e=>{const t=e.target;if(t.dataset.f){const ei=+t.closest('.ex').dataset.ei;setTimeout(()=>refreshCard(ei),250);return}if(t.id==='progEx'){S.progEx=t.value;render()}else if(t.dataset.r&&t.tagName==='SELECT'){routineEdit(t);render()}});
function routineEdit(t){const d=rDay(t.dataset.d);if(!d)return;const f=t.dataset.r;
 if(f==='dname'){d.name=t.value;const l=$(`[data-dlabel="${d.id}"]`);if(l)l.textContent=t.value}else if(f==='wd')d.wd=t.value===''?null:+t.value;
 else if(f==='gex'||f==='gkg'||f==='greps'){if(f==='gex'){if(!t.value)d.goal=null;else if(!d.goal||d.goal.ex!==t.value)d.goal={ex:t.value,kg:'',reps:''}}else if(d.goal)d.goal[f.slice(1)]=t.value;syncGoal(d)}
 else{const x=rEx(d,t.dataset.e);if(!x)return;if(f==='name')x.name=t.value;else if(f==='rest')x.rest=num(t.value)||90;else if(f==='note')x.note=t.value;else if(f==='bw')x.bw=t.checked;else if(f==='step'){const v=num(t.value);if(v>0)x.step=v;else delete x.step}else{const s=x.sets[+t.dataset.s];if(s)s[f]=t.value}}const gl=$(`[data-glabel="${d.id}"]`);if(gl)gl.textContent=goalLabel(d);saveRoutine()}

/* ---------- arranque ---------- */
function render(){const y=scrollY;view.innerHTML=!S.loaded?'<p class="empty">Cargando tus datos…</p>':({hoy:viewHoy,rutina:viewRutina,progreso:viewProgreso,comida:viewComida})[S.tab]();
 $$('.tab').forEach(b=>b.setAttribute('aria-current',b.dataset.t===S.tab?'page':'false'));
 if(S.tab==='rutina'&&!$('#exnames')){const dl=document.createElement('datalist');dl.id='exnames';dl.innerHTML=exNames().map(n=>`<option value="${esc(n)}">`).join('');view.appendChild(dl)}
 scrollTo(0,y)}
/* ---------- datos y respaldo ---------- */
const stamp=()=>todayKey();
async function saveFile(name,text,type){const f=new File([text],name,{type});
 if(matchMedia('(pointer:coarse)').matches&&navigator.canShare?.({files:[f]})){try{await navigator.share({files:[f]});return true}catch(e){if(e.name==='AbortError')return false}}
 const a=document.createElement('a'),u=URL.createObjectURL(f);a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),60000);return true}
const hasData=()=>[S.sessions,S.food,S.body].some(o=>Object.keys(o).length);
/* Recordatorio: 14 días desde el último respaldo, o desde el primer registro si nunca hubo uno. */
function backupDue(){const first=[S.sessions,S.food,S.body].flatMap(o=>Object.keys(o)).sort()[0],from=S.meta.lastBackup||first;return !!first&&from<=addDays(todayKey(),-14)}
let installEvt=null;
const installed=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
async function dataSheet(){const safe=await navigator.storage?.persisted?.().catch(()=>false),ios=/iPhone|iPad|iPod/.test(navigator.userAgent);
 openSheet(`<h2>Datos y respaldo</h2><p class="sub">Tus datos están solo en este dispositivo. Guarda un respaldo fuera del teléfono, por ejemplo en Drive o en tu correo.</p>
 <p class="empty">${Object.values(S.sessions).filter(s=>work(s).length).length} sesiones con series · ${Object.values(S.food).filter(f=>f.items.length).length} días de comida · ${Object.keys(S.body).length} pesos<br>Último respaldo: ${S.meta.lastBackup?esc(longDate(S.meta.lastBackup)):'ninguno'}<br>Protección contra borrado automático: ${safe?'activa':'no concedida por el navegador'}</p>
 <div class="stack"><button class="btn" id="bJson">Exportar respaldo</button><button class="btn ghost" id="bImp">Importar respaldo</button><button class="btn ghost" id="bSets">Series en CSV</button><button class="btn ghost" id="bFood">Comidas en CSV</button>${S.prev?'<button class="btn ghost" id="bPrev">Volver a los datos previos a la importación</button>':''}${installEvt&&!installed()?'<button class="btn ghost" id="bInst">Instalar la app</button>':''}</div>
 ${!installed()&&ios?'<p class="sub" style="margin-top:12px">Para instalarla en iPhone: abre esta página en Safari, toca Compartir y luego Agregar a inicio. Importa el respaldo dentro de la app instalada, porque no comparte datos con Safari.</p>':''}
 <div class="actions"><button class="btn ghost" data-act="closesheet">Cerrar</button></div>`);
 $('#bJson').onclick=async()=>{if(await saveFile(`diario-fuerza-${stamp()}.json`,JSON.stringify(makeBackup(allData()),null,1),'application/json')){S.meta.lastBackup=todayKey();save('meta','x');closeSheet();render();toast('Respaldo exportado. Revisa que quedó guardado.')}};
 $('#bSets').onclick=()=>saveFile(`series-${stamp()}.csv`,setsCsv(S.sessions),'text/csv');$('#bFood').onclick=()=>saveFile(`comidas-${stamp()}.csv`,foodCsv(S.food),'text/csv');
 $('#bImp').onclick=()=>$('#file').click();
 if($('#bPrev'))$('#bPrev').onclick=()=>confirmSheet('¿Volver atrás?','Recuperas los datos de antes de la última importación. Lo anotado después se pierde.','Volver',()=>applyData(S.prev,null,'Datos anteriores recuperados'));
 if($('#bInst'))$('#bInst').onclick=async()=>{const e=installEvt;installEvt=null;closeSheet();e.prompt()}}
async function applyData(d,prev,msg){if(await store.replaceAll(d,prev)){await reload();toast(msg)}else toast('No se pudo importar. Tus datos no cambiaron.')}
$('#file').addEventListener('change',async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;let b;
 try{b=readBackup(await f.text())}catch(err){return openSheet(`<h2>No se pudo importar</h2><p class="sub">${esc(err.message)} Tus datos no cambiaron.</p><div class="actions"><button class="btn" data-act="closesheet">Entendido</button></div>`)}
 const d=b.data,n=o=>Object.keys(o).length,prev=clone(allData()),what=`${n(d.sessions)} sesiones, ${n(d.food)} días de comida y ${n(d.body)} pesos.${b.skipped?` ${b.skipped} registros no se pudieron leer.`:''}`;
 openSheet(`<h2>Importar respaldo</h2><p class="sub">El archivo trae ${esc(what)}</p><div class="stack"><button class="btn" id="iRep">${hasData()?'Reemplazar todo':'Importar'}</button>${hasData()?'<button class="btn ghost" id="iMer">Agregar solo las fechas que faltan</button>':''}<button class="btn ghost" data-act="closesheet">Cancelar</button></div>${hasData()?'<p class="sub" style="margin-top:12px">Reemplazar cambia también tu rutina y tus metas. Podrás volver atrás desde Datos y respaldo.</p>':''}`);
 $('#iRep').onclick=()=>{closeSheet();applyData(replaceData(d),prev,'Respaldo importado')};if($('#iMer'))$('#iMer').onclick=()=>{closeSheet();applyData(mergeData(allData(),d),prev,'Fechas agregadas')}});

/* ---------- inicio ---------- */
addEventListener('beforeinstallprompt',e=>{e.preventDefault();installEvt=e});
let lastToday=todayKey();
document.addEventListener('visibilitychange',()=>{if(document.hidden)return;const t=todayKey();if(t!==lastToday){if(S.date===lastToday)S.date=t;if(S.foodDate===lastToday)S.foodDate=t;lastToday=t;render()}});
/* Una versión nueva se instala en segundo plano y se activa solo cuando la persona lo pide. */
async function sw(){if(!('serviceWorker'in navigator))return;const had=!!navigator.serviceWorker.controller;let asked=false;
 navigator.serviceWorker.addEventListener('controllerchange',()=>{if(had&&asked)location.reload()});
 const reg=await navigator.serviceWorker.register('sw.js'),offer=w=>toast('Hay una versión nueva','Actualizar',()=>{asked=true;w.postMessage('skip')},0);
 if(reg.waiting&&had)offer(reg.waiting);
 reg.addEventListener('updatefound',()=>{const w=reg.installing;w.addEventListener('statechange',()=>{if(w.state==='installed'&&navigator.serviceWorker.controller)offer(w)})})}
(async()=>{render();try{await reload();S.loaded=true;render();if(backupDue())banner('Hace más de dos semanas que no guardas un respaldo.','<button class="btn small" data-act="data">Respaldo</button>');persist()}
 catch(e){console.error(e);view.innerHTML='<div class="card"><h2>No se pudieron abrir tus datos</h2><p class="sub">No se ha borrado nada. Cierra las otras ventanas de la app y vuelve a intentar. Si usas navegación privada, ábrela en modo normal.</p><button class="btn" id="again">Reintentar</button></div>';$('#again').onclick=()=>location.reload()}
 sw().catch(e=>console.warn('Sin modo offline',e))})();
