// Encuesta de diagnóstico Punto Cri-ITO (Anexo A del documento).
// Anónima: no se guarda nombre, correo ni teléfono.
const POBLACION=7134; // matrícula de referencia (Data México, 2022)
const Q=[
 {id:'rel',t:'Tu relación con el ITO',type:'radio',o:['Estudiante','Docente','Personal administrativo','Personal de mantenimiento','Otro']},
 {id:'carrera',t:'Carrera o área (opcional)',type:'text',max:60},
 {id:'turno',t:'Turno',type:'radio',o:['Matutino','Vespertino']},
 {id:'freq',t:'¿Con qué frecuencia observas basura acumulada, fugas de agua o luces encendidas sin necesidad en el campus?',type:'radio',o:['Casi todos los días','Una o dos veces por semana','Rara vez','Nunca']},
 {id:'probs',t:'¿Qué problemas has observado? (puedes marcar varios)',type:'check',o:['Contenedores llenos','Fugas o falta de agua en sanitarios','Luces encendidas de día','Aire acondicionado encendido sin uso','Puertas o mobiliario dañado','Otro']},
 {id:'reporta',t:'Cuando observas una falla, ¿la reportas?',type:'radio',o:['Siempre','A veces','Nunca']},
 {id:'medio',t:'Si la reportas, ¿por qué medio?',type:'radio',o:['Aviso verbal','Visita a una oficina','Mensaje','Otro','No reporto']},
 {id:'porque',t:'Si no la reportas, ¿por qué?',type:'radio',o:['No sé a quién avisar','Creo que no la atenderán','No tengo tiempo','Otro','Sí reporto']},
 {id:'rapidez',t:'¿Con qué rapidez crees que se atienden estas fallas?',type:'radio',o:['En horas','En días','En semanas','No lo sé']},
 {id:'usaria',t:'¿Usarías una página web con el croquis del campus para reportar problemas desde tu teléfono?',type:'radio',o:['Sí','Tal vez','No']},
 {id:'motiv',t:'¿Qué te motivaría a usarla? (opcional; no escribas datos personales)',type:'text',max:200}
];
const $=s=>document.querySelector(s);
const esc=s=>{const d=document.createElement('div');d.textContent=s==null?'':s;return d.innerHTML};

// ---- almacenamiento: Firestore si está configurado, si no localStorage ----
const cloud=typeof firebase!=='undefined'&&FIREBASE_CONFIG.apiKey&&!FIREBASE_CONFIG.apiKey.startsWith('PEGA');
let store;
if(cloud){
  firebase.initializeApp(FIREBASE_CONFIG);
  const col=firebase.firestore().collection('encuestas');
  store={mode:'nube',add:d=>col.add(d),subscribe:(f,e)=>col.onSnapshot(s=>f(s.docs.map(x=>x.data())),e)};
}else{
  const K='tecreporta_encuestas',subs=[];
  const read=()=>{try{return JSON.parse(localStorage.getItem(K))||[]}catch(e){return[]}};
  store={mode:'local',
    async add(d){const l=read();l.push(d);localStorage.setItem(K,JSON.stringify(l));subs.forEach(f=>f(l))},
    subscribe(f){subs.push(f);f(read())}};
}
let data=[],tab='resp',sent=0;

function formView(){
  return (sent?`<div class="ok">✅ Respuesta enviada (${sent} en este dispositivo). Gracias. Puedes registrar otra persona.</div>`:'')+
  `<p class="mut">Encuesta anónima y voluntaria, de unos tres minutos. No escribas nombres ni datos de contacto.</p><form id="f">`+
  Q.map((q,i)=>`<div class="card"><h2>${i+1}. ${esc(q.t)}</h2>`+
    (q.type==='text'?`<input type="text" name="${q.id}" maxlength="${q.max}">`:
     q.o.map(o=>`<label class="o"><input type="${q.type==='radio'?'radio':'checkbox'}" name="${q.id}" value="${esc(o)}"><span>${esc(o)}</span></label>`).join(''))+
  `</div>`).join('')+
  `<button class="btn p" type="submit">Enviar respuesta</button><div class="err" id="er"></div></form>`;
}
async function submit(e){
  e.preventDefault();
  const fd=new FormData(e.target),d={};
  const req=['rel','freq','probs','reporta','rapidez','usaria'];
  for(const q of Q){
    if(q.type==='check'){const v=fd.getAll(q.id);if(v.length)d[q.id]=v}
    else{const v=(fd.get(q.id)||'').toString().trim();if(v)d[q.id]=v}
  }
  const miss=req.filter(k=>!d[k]);
  if(miss.length){$('#er').textContent='Faltan preguntas obligatorias: '+miss.map(k=>Q.findIndex(q=>q.id===k)+1).join(', ')+'.';return}
  d.ts=Date.now();
  try{await store.add(d);sent++;draw();window.scrollTo(0,0)}
  catch(err){$('#er').textContent='No se pudo guardar. Revisa la conexión y las reglas de Firestore.';console.error(err)}
}

function resultsView(){
  const n=data.length;
  const e=n>1?1.96*Math.sqrt(.25/n*(POBLACION-n)/(POBLACION-1))*100:null;
  let h=`<div class="kpis"><div class="card"><b>${n}</b><small>respuestas</small></div>
   <div class="card"><b>${e==null?'—':'±'+e.toFixed(1)+' %'}</b><small>margen de error aprox. (95 %)</small></div>
   <div class="card"><b>${n?Math.round(data.filter(d=>d.usaria==='Sí').length/n*100):0} %</b><small>usaría la plataforma</small></div></div>
   <p class="mut">El margen de error solo es válido si la muestra fue aleatoria; si no, descríbela como muestra por conveniencia. Población de referencia: ${POBLACION.toLocaleString('es-MX')} estudiantes.</p>
   <p><button class="btn" id="csv">Descargar CSV</button></p>`;
  for(const q of Q.filter(q=>q.type!=='text')){
    const c=Object.fromEntries(q.o.map(o=>[o,0]));
    let base=0;
    data.forEach(d=>{const v=d[q.id];if(!v)return;base++;(Array.isArray(v)?v:[v]).forEach(x=>{if(x in c)c[x]++})});
    h+=`<div class="card"><h2>${esc(q.t)}</h2>`+q.o.map(o=>{const p=base?c[o]/base*100:0;return `<div class="row"><span>${esc(o)}</span><div><div class="bar" style="width:${p}%"></div></div><b>${c[o]} · ${p.toFixed(0)}%</b></div>`}).join('')+`</div>`;
  }
  const t=data.filter(d=>d.motiv).map(d=>d.motiv);
  h+=`<div class="card"><h2>Qué motivaría a usar la plataforma</h2>${t.length?'<ul>'+t.map(x=>`<li>${esc(x)}</li>`).join('')+'</ul>':'<span class="mut">Sin comentarios todavía.</span>'}</div>`;
  return h;
}
function csv(){
  const cols=Q.map(q=>q.id).concat('ts');
  const cell=v=>'"'+String(Array.isArray(v)?v.join('; '):(v??'')).replace(/"/g,'""')+'"';
  const txt=[cols.join(',')].concat(data.map(d=>cols.map(c=>cell(d[c])).join(','))).join('\n');
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['﻿'+txt],{type:'text/csv'}));a.download='encuesta_punto_cri_ito.csv';a.click();
}
function draw(){
  document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('on',b.dataset.t===tab));
  const m=$('#main');
  if(tab==='resp'){m.innerHTML=formView();$('#f').onsubmit=submit}
  else{m.innerHTML=resultsView();$('#csv').onclick=csv}
}
document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>{tab=b.dataset.t;draw()});
$('#modo').textContent=store.mode==='nube'?'🟢 en vivo':'💾 demo (solo este navegador)';
if(store.mode==='local')$('#ban').textContent='Modo demostración: pega tus datos de Firebase en js/firebase-config.js para guardar las respuestas en la nube.';
store.subscribe(l=>{data=l;if(tab==='res')draw()},e=>{$('#ban').textContent='Error leyendo resultados: revisa las reglas de Firestore.'});
draw();
